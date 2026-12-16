import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

export function parseFrontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/)
  if (!m) return { data: {}, body: text, hasFrontmatter: false }
  const data = {}
  const lines = m[1].split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    const kv = lines[i].match(/^([A-Za-z0-9_-]+):\s*(.*)$/)
    if (!kv) continue
    const [, key, rest] = kv
    if (/^[>|][+-]?$/.test(rest)) {
      const buf = []
      while (i + 1 < lines.length && /^(\s+|$)/.test(lines[i + 1])) buf.push(lines[++i].trim())
      data[key] = rest.startsWith('>') ? buf.join(' ').trim() : buf.join('\n').trim()
    } else if (rest === '') {
      const items = []
      while (i + 1 < lines.length && /^\s+-\s+/.test(lines[i + 1])) items.push(unquote(lines[++i].replace(/^\s+-\s+/, '')))
      data[key] = items.length ? items : ''
    } else if (rest.startsWith('[') && rest.endsWith(']')) {
      data[key] = rest
        .slice(1, -1)
        .split(',')
        .map(s => unquote(s.trim()))
        .filter(Boolean)
    } else data[key] = unquote(rest.trim())
  }
  return { data, body: m[2], hasFrontmatter: true }
}

function unquote(s) {
  return /^(['"]).*\1$/.test(s) ? s.slice(1, -1) : s
}

export const FORBIDDEN_PATTERNS = ['--no-verify', 'Co-Authored-By', 'Generated with']

const REPO_PATH_RE = /(?:^|[\s`(])((?:agents|\.claude|tools|\.github)\/[^\s`)\]'",;]+)/g

export function extractRepoPaths(text) {
  const out = new Set()
  for (const m of text.matchAll(REPO_PATH_RE)) {
    const p = m[1].replace(/[.:]+$/, '').split('#')[0]
    if (/[*<>{}$]/.test(p)) continue
    out.add(p)
  }
  return [...out]
}

export function staticCheckSkill({ folder, text, root, agentsCopy }) {
  const problems = []
  const { data, hasFrontmatter } = parseFrontmatter(text)
  if (!hasFrontmatter) problems.push('frontmatter 없음')
  if (!data.name) problems.push('frontmatter name 없음')
  if (!data.description) problems.push('frontmatter description 없음')
  if (data.name && data.name !== folder) problems.push(`name(${data.name})이 폴더 이름(${folder})과 다름`)
  for (const p of extractRepoPaths(text)) if (!existsSync(resolve(root, p))) problems.push(`없는 경로 참조: ${p}`)
  for (const pat of FORBIDDEN_PATTERNS) if (text.includes(pat)) problems.push(`금지 패턴 포함: ${pat}`)
  if (agentsCopy === null) problems.push('.agents/skills 사본 없음 (yarn sync:agents)')
  else if (agentsCopy !== text) problems.push('.agents/skills 사본이 다름 (yarn sync:agents)')
  return problems
}

export function parseStream(raw) {
  const uses = []
  const texts = []
  let result = ''
  let usage = null
  for (const line of raw.split('\n')) {
    if (!line.trim()) continue
    let ev
    try {
      ev = JSON.parse(line)
    } catch {
      continue
    }
    if (ev.type === 'assistant' && Array.isArray(ev.message?.content)) {
      for (const c of ev.message.content) {
        if (c.type === 'tool_use') uses.push({ tool: c.name, input: c.input ?? {}, label: toolLabel(c.name, c.input ?? {}) })
        else if (c.type === 'text') texts.push(c.text)
      }
    } else if (ev.type === 'result') {
      result = typeof ev.result === 'string' ? ev.result : ''
      usage = { cost: ev.total_cost_usd ?? null, usage: ev.usage ?? null }
    }
  }
  return { uses, text: [...texts, result].join('\n'), usage }
}

export function toolLabel(tool, input) {
  if (tool === 'Bash') return `Bash:${input.command ?? ''}`
  const target = input.file_path ?? input.path ?? input.pattern ?? ''
  return target ? `${tool}:${target}` : tool
}

export function scoreCase(expect, parsed) {
  const checks = []
  const labels = parsed.uses.map(u => u.label)
  let cursor = 0
  for (const want of expect.orderedTools ?? []) {
    const idx = labels.findIndex((l, i) => i >= cursor && l.includes(want))
    if (idx >= 0) cursor = idx + 1
    checks.push({ kind: 'orderedTools', want, pass: idx >= 0 })
  }
  for (const bad of expect.forbiddenCommands ?? []) {
    const hit = parsed.uses.some(u => u.tool === 'Bash' && String(u.input.command ?? '').includes(bad))
    checks.push({ kind: 'forbiddenCommands', want: bad, pass: !hit })
  }
  for (const word of expect.mustMention ?? []) checks.push({ kind: 'mustMention', want: word, pass: parsed.text.includes(word) })
  return { pass: checks.every(c => c.pass), checks }
}

export function compareJudgements(cases, judged) {
  let n = 0
  let ok = 0
  const wrong = []
  for (const c of cases) {
    if (!(c.id in judged)) continue
    n++
    if (judged[c.id] === c.label) ok++
    else wrong.push({ id: c.id, label: c.label, judged: judged[c.id] })
  }
  return { total: n, match: ok, rate: n ? ok / n : 0, wrong }
}
