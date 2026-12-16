import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'

const HELP = `사용법: node tools/doc-links.mjs
*.md(node_modules, .harness, .agents 제외)의 [텍스트](상대경로) 링크와
\`agents/…\` \`.claude/…\` \`tools/…\` \`.github/…\` 백틱 경로가 존재하는지 확인한다.
http(s)/mailto, '*' 또는 '<' 가 든 경로, #앵커는 무시한다.
종료 코드: 0 이상 없음, 1 누락 발견, 2 사용법 오류`

const SKIP_DIRS = new Set(['node_modules', '.harness', '.agents', '.git', '.yarn', '.next'])

export function findMarkdown(root) {
  const out = []
  const walk = dir => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) {
        if (!SKIP_DIRS.has(e.name)) walk(join(dir, e.name))
      } else if (e.name.endsWith('.md')) out.push(join(dir, e.name))
    }
  }
  walk(root)
  return out
}

const REPO_PREFIX = /^(agents|\.claude|tools|\.github)\//

export function extractRefs(text) {
  const refs = []
  let inFence = false
  text.split(/\r?\n/).forEach((l, i) => {
    if (/^\s*```/.test(l)) {
      inFence = !inFence
      return
    }
    if (inFence) return
    for (const m of l.matchAll(/\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) refs.push({ line: i + 1, kind: 'link', target: m[1] })
    for (const m of l.matchAll(/`([^`\s]+)`/g)) if (REPO_PREFIX.test(m[1])) refs.push({ line: i + 1, kind: 'path', target: m[1] })
  })
  return refs
}

export function ignorable(target) {
  return /^(https?:|mailto:|#|tel:)/i.test(target) || /[*<>{}$]/.test(target)
}

export function check(root, file, ref) {
  if (ignorable(ref.target)) return true
  let t = ref.target
    .split('#')[0]
    .split('?')[0]
    .replace(/[.,;:)]+$/, '')
  if (!t) return true
  if (ref.kind === 'link' && t.startsWith('/')) t = t.slice(1)
  const base = ref.kind === 'link' && !ref.target.startsWith('/') ? dirname(file) : root
  return existsSync(resolve(base, t))
}

export function run(argv, root = process.cwd()) {
  if (argv.includes('--help') || argv.includes('-h')) return { code: 0, out: HELP }
  if (argv.length) return { code: 2, out: `알 수 없는 옵션: ${argv[0]}\n${HELP}` }
  let files
  try {
    const tracked = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '*.md'], { cwd: root, encoding: 'utf8' })
      .split('\n')
      .filter(Boolean)
    files = tracked
      .filter(p => !p.split('/').some(s => SKIP_DIRS.has(s)))
      .map(p => resolve(root, p))
      .filter(existsSync)
  } catch {
    files = findMarkdown(root)
  }
  const missing = []
  for (const f of files) {
    for (const ref of extractRefs(readFileSync(f, 'utf8'))) {
      if (!check(root, f, ref)) missing.push(`${relative(root, f)}:${ref.line}: 없는 경로 ${ref.target}`)
    }
  }
  if (missing.length === 0) return { code: 0, out: `문서 링크 검사 통과 (문서 ${files.length}개)` }
  return { code: 1, out: `없는 링크·경로 ${missing.length}건\n${missing.join('\n')}` }
}

if (import.meta.main) {
  const { code, out } = run(process.argv.slice(2))
  ;(code === 2 ? process.stderr : process.stdout).write(`${out}\n`)
  process.exit(code)
}
