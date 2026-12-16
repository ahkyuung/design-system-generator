import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'

const HELP = `사용법: node tools/doc-links.mjs
*.md(node_modules, .harness, .agents 제외)의 [텍스트](상대경로)·[텍스트](<경로>)·[참조]: 경로 링크와
\`agents/…\` \`.claude/…\` \`tools/…\` \`.github/…\` 백틱 경로가 존재하는지 확인한다.
http(s)/mailto, '*' 또는 '<' 가 든 경로, #앵커는 무시한다. 코드 펜스(\`\`\`·~~~) 안은 보지 않는다.
%xx는 디코딩하고, 저장소 안 경로는 실제 파일 이름의 대소문자까지 같아야 한다.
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
const FENCE_OPEN = /^ {0,3}(`{3,}|~{3,})(.*)$/
const REFERENCE_DEFINITION = /^ {0,3}\[[^\]]+\]:\s*(<[^>]*>|\S+)/

function readDestination(line, start) {
  if (line[start] === '<') {
    const end = line.indexOf('>', start + 1)
    return end === -1 ? null : line.slice(start + 1, end)
  }
  let depth = 0
  let i = start
  for (; i < line.length; i++) {
    const ch = line[i]
    if (ch === '\\') {
      i++
      continue
    }
    if (/\s/.test(ch)) break
    if (ch === '(') depth++
    else if (ch === ')') {
      if (depth === 0) break
      depth--
    }
  }
  return i === start ? null : line.slice(start, i)
}

function inlineLinkTargets(line) {
  const targets = []
  for (const m of line.matchAll(/\]\(/g)) {
    const target = readDestination(line, m.index + 2)
    if (target !== null) targets.push(target)
  }
  return targets
}

export function extractRefs(text) {
  const refs = []
  let fence = null
  text.split(/\r?\n/).forEach((l, i) => {
    if (fence) {
      const close = l.match(/^ {0,3}(`{3,}|~{3,})\s*$/)
      if (close && close[1][0] === fence.char && close[1].length >= fence.length) fence = null
      return
    }
    const open = l.match(FENCE_OPEN)
    if (open && !(open[1][0] === '`' && open[2].includes('`'))) {
      fence = { char: open[1][0], length: open[1].length }
      return
    }
    for (const target of inlineLinkTargets(l)) refs.push({ line: i + 1, kind: 'link', target })
    const definition = l.match(REFERENCE_DEFINITION)
    if (definition) refs.push({ line: i + 1, kind: 'link', target: definition[1].replace(/^<|>$/g, '') })
    for (const m of l.matchAll(/`([^`\s]+)`/g)) if (REPO_PREFIX.test(m[1])) refs.push({ line: i + 1, kind: 'path', target: m[1] })
  })
  return refs
}

export function ignorable(target) {
  return /^(https?:|mailto:|#|tel:)/i.test(target) || /[*<>{}$]/.test(target)
}

function decodePath(path) {
  try {
    return decodeURIComponent(path)
  } catch {
    return path
  }
}

const listCache = new Map()

function listDir(dir) {
  if (!listCache.has(dir)) {
    let names = null
    try {
      names = new Set(readdirSync(dir))
    } catch {
      names = null
    }
    listCache.set(dir, names)
  }
  return listCache.get(dir)
}

export function existsExactCase(root, absPath) {
  if (!existsSync(absPath)) return false
  const rel = relative(root, absPath)
  if (rel === '' || rel.startsWith('..') || isAbsolute(rel)) return true
  let dir = root
  for (const segment of rel.split(sep)) {
    if (!listDir(dir)?.has(segment)) return false
    dir = join(dir, segment)
  }
  return true
}

export function check(root, file, ref) {
  if (ignorable(ref.target)) return true
  let t = decodePath(ref.target.split('#')[0].split('?')[0])
  if (ref.kind === 'path') t = t.replace(/[.,;:)]+$/, '')
  if (!t) return true
  if (ref.kind === 'link' && t.startsWith('/')) t = t.slice(1)
  const base = ref.kind === 'link' && !ref.target.startsWith('/') ? dirname(file) : root
  return existsExactCase(root, resolve(base, t))
}

export function run(argv, root = process.cwd()) {
  if (argv.includes('--help') || argv.includes('-h')) return { code: 0, out: HELP }
  if (argv.length) return { code: 2, out: `알 수 없는 옵션: ${argv[0]}\n${HELP}` }
  let files
  try {
    const tracked = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z', '*.md'], { cwd: root, encoding: 'utf8' })
      .split('\0')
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
