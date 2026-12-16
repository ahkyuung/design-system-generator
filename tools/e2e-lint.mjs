import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const HELP = `사용법: node tools/e2e-lint.mjs
e2e/**/*.spec.ts 첫 비어 있지 않은 줄이 '// covers: ID, ID' 이고 ID가 agents/guides/domain/*.md에 있는지,
waitForTimeout / networkidle / test.only / CSS·XPath 로케이터 / 위치 기반 셀렉터(.nth( .first() .last())가 없는지 검사한다.
위치 기반 셀렉터는 바로 윗줄 주석에 '순서'를 단언하는 이유가 있을 때만 허용한다(e2e-common.md §4).
e2e 폴더가 없으면 'E2E 없음'을 출력하고 종료 0.
종료 코드: 0 이상 없음, 1 발견, 2 사용법 오류`

const ID_RE = /[A-Z0-9]+(?:-[A-Z0-9]+)*-\d+/g

export const FORBIDDEN = [
  [/waitForTimeout/, 'waitForTimeout 금지'],
  [/networkidle/, 'networkidle 금지'],
  [/\btest\.only\b/, 'test.only 금지'],
  [/page\.locator\(\s*['"`]css/, "page.locator('css…') 금지"],
  [/xpath=/, 'xpath= 금지'],
]

const POSITIONAL = /\.(?:nth\(|first\(\)|last\(\))/
const POSITIONAL_REASON = /^\s*\/\/.*순서/

export function collectIds(root) {
  const dir = join(root, 'agents/guides/domain')
  const ids = new Set()
  if (!existsSync(dir)) return ids
  for (const f of readdirSync(dir)) if (f.endsWith('.md')) for (const m of readFileSync(join(dir, f), 'utf8').matchAll(ID_RE)) ids.add(m[0])
  return ids
}

export function lintSpec(text, ids) {
  const problems = []
  const lines = text.split(/\r?\n/)
  const firstIdx = lines.findIndex(l => l.trim() !== '')
  const m = firstIdx >= 0 ? lines[firstIdx].match(/^\/\/ covers: (.+)$/) : null
  if (!m) problems.push({ line: firstIdx + 1 || 1, msg: "첫 줄이 '// covers: ID, ID' 형식이 아님" })
  else {
    const list = m[1].split(',').map(s => s.trim())
    for (const id of list) {
      if (!new RegExp(`^${ID_RE.source}$`).test(id)) problems.push({ line: firstIdx + 1, msg: `covers ID 형식 오류: ${id}` })
      else if (!ids.has(id)) problems.push({ line: firstIdx + 1, msg: `도메인 문서에 없는 ID: ${id}` })
    }
  }
  lines.forEach((l, i) => {
    if (/^\s*\/\//.test(l) && i === firstIdx) return
    for (const [re, msg] of FORBIDDEN) if (re.test(l)) problems.push({ line: i + 1, msg })
    if (POSITIONAL.test(l) && !POSITIONAL_REASON.test(lines[i - 1] ?? '')) {
      problems.push({ line: i + 1, msg: '.nth( .first() .last() 금지 (위치 기반 셀렉터, 순서가 단언 대상이면 윗줄 주석에 이유)' })
    }
  })
  return problems
}

function findSpecs(dir) {
  const out = []
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name)
    if (e.isDirectory()) out.push(...findSpecs(p))
    else if (e.name.endsWith('.spec.ts')) out.push(p)
  }
  return out
}

export function run(argv, root = process.cwd()) {
  if (argv.includes('--help') || argv.includes('-h')) return { code: 0, out: HELP }
  if (argv.length) return { code: 2, out: `알 수 없는 옵션: ${argv[0]}\n${HELP}` }
  const dir = join(root, 'e2e')
  if (!existsSync(dir)) return { code: 0, out: 'E2E 없음' }
  const specs = findSpecs(dir)
  if (specs.length === 0) return { code: 0, out: 'E2E 없음 (스펙 파일 0개)' }
  const ids = collectIds(root)
  const out = []
  for (const f of specs) for (const p of lintSpec(readFileSync(f, 'utf8'), ids)) out.push(`${relative(root, f)}:${p.line}: ${p.msg}`)
  if (out.length === 0) return { code: 0, out: `E2E 정적 검사 통과 (스펙 ${specs.length}개)` }
  return { code: 1, out: `E2E 규칙 위반 ${out.length}건\n${out.join('\n')}` }
}

if (import.meta.main) {
  const { code, out } = run(process.argv.slice(2))
  ;(code === 2 ? process.stderr : process.stdout).write(`${out}\n`)
  process.exit(code)
}
