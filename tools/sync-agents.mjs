import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'

import { parseFrontmatter } from './skill-evals/lib.mjs'

const HELP = `사용법: node tools/sync-agents.mjs [--check]
  (기본)   .claude/skills/* → .agents/skills/*, .claude/agents/*.md → .codex/agents/*.toml 생성
           .codex/config.toml 은 없을 때만 만든다
  --check  메모리에서 계산해 디스크와 비교, 어긋나면 파일을 나열하고 종료 1
종료 코드: 0 일치/생성 완료, 1 어긋남, 2 사용법 오류`

// 모델 매핑의 정본은 오케스트레이션 가이드 §5 표
export const MODEL_MAP = {
  opus: { model: 'gpt-5.2', effort: 'high' },
  sonnet: { model: 'gpt-5.2', effort: 'medium' },
  haiku: { model: 'gpt-5.2', effort: 'low' },
}

const HEADER = '# 생성물 — 직접 수정 금지 (yarn sync:agents)'

const q = s => JSON.stringify(String(s))

export function toToml({ name, description, model, tools, body }) {
  const m = MODEL_MAP[String(model ?? 'sonnet').toLowerCase()] ?? MODEL_MAP.sonnet
  const instr = body.trim()
  const multi = instr.includes("'''") ? q(instr) : `'''\n${instr}\n'''`
  const lines = [HEADER, `name = ${q(name)}`, `description = ${q(description)}`, `model = ${q(m.model)}`, `model_reasoning_effort = ${q(m.effort)}`]
  const toolList = Array.isArray(tools)
    ? tools
    : tools
      ? String(tools)
          .split(',')
          .map(s => s.trim())
          .filter(Boolean)
      : []
  if (toolList.length) lines.push(`# Claude 도구: ${toolList.join(', ')}`)
  lines.push(`developer_instructions = ${multi}`, '')
  return lines.join('\n')
}

function walkFiles(dir) {
  const out = []
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name)
    if (e.isDirectory()) out.push(...walkFiles(p))
    else out.push(p)
  }
  return out
}

export function computeOutputs(root) {
  const out = new Map()
  const skillsDir = join(root, '.claude/skills')
  if (existsSync(skillsDir)) {
    for (const e of readdirSync(skillsDir, { withFileTypes: true })) {
      if (!e.isDirectory() || !existsSync(join(skillsDir, e.name, 'SKILL.md'))) continue
      for (const f of walkFiles(join(skillsDir, e.name)))
        out.set(join('.agents/skills', e.name, relative(join(skillsDir, e.name), f)), readFileSync(f))
    }
  }
  const agentsDir = join(root, '.claude/agents')
  if (existsSync(agentsDir)) {
    for (const f of readdirSync(agentsDir).filter(n => n.endsWith('.md'))) {
      const { data, body } = parseFrontmatter(readFileSync(join(agentsDir, f), 'utf8'))
      const name = data.name || f.replace(/\.md$/, '')
      out.set(
        join('.codex/agents', `${name}.toml`),
        toToml({ name, description: data.description ?? '', model: data.model, tools: data.tools, body })
      )
    }
  }
  return out
}

const CONFIG_TOML = `# 최초 1회 생성 (이후 직접 수정 가능)
# 프로젝트 지침은 AGENTS.md 를 읽는다.
project_doc_fallback_filenames = ["AGENTS.md"]
`

export function diff(root, outputs) {
  const drift = []
  for (const [rel, content] of outputs) {
    const abs = join(root, rel)
    if (!existsSync(abs)) drift.push(`없음: ${rel}`)
    else if (!readFileSync(abs).equals(Buffer.from(content))) drift.push(`다름: ${rel}`)
  }
  for (const rel of stale(root, outputs)) drift.push(`남음(원본 없음): ${rel}`)
  return drift
}

function stale(root, outputs) {
  const found = []
  const skills = join(root, '.agents/skills')
  if (existsSync(skills)) for (const f of walkFiles(skills)) if (!outputs.has(relative(root, f))) found.push(relative(root, f))
  const agents = join(root, '.codex/agents')
  if (existsSync(agents))
    for (const n of readdirSync(agents)) if (n.endsWith('.toml') && !outputs.has(join('.codex/agents', n))) found.push(join('.codex/agents', n))
  return found
}

export function run(argv, root = process.cwd()) {
  for (const a of argv) if (!['--check', '--help', '-h'].includes(a)) return { code: 2, out: `알 수 없는 옵션: ${a}\n${HELP}` }
  if (argv.includes('--help') || argv.includes('-h')) return { code: 0, out: HELP }
  const outputs = computeOutputs(root)
  if (argv.includes('--check')) {
    const drift = diff(root, outputs)
    if (drift.length === 0) return { code: 0, out: `Codex 생성물 일치 (${outputs.size}개)` }
    return { code: 1, out: `Codex 생성물이 어긋남 ${drift.length}건 (yarn sync:agents 로 갱신)\n${drift.join('\n')}` }
  }
  for (const rel of stale(root, outputs)) rmSync(join(root, rel))
  for (const [rel, content] of outputs) {
    const abs = join(root, rel)
    mkdirSync(dirname(abs), { recursive: true })
    writeFileSync(abs, content)
  }
  const cfg = join(root, '.codex/config.toml')
  let note = ''
  if (!existsSync(cfg)) {
    mkdirSync(dirname(cfg), { recursive: true })
    writeFileSync(cfg, CONFIG_TOML)
    note = ', .codex/config.toml 새로 만듦'
  }
  return { code: 0, out: `동기화 완료: ${outputs.size}개 파일${note}` }
}

if (import.meta.main) {
  const { code, out } = run(process.argv.slice(2))
  ;(code === 2 ? process.stderr : process.stdout).write(`${out}\n`)
  process.exit(code)
}
