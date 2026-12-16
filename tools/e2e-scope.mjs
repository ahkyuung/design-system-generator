import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const HELP = `사용법: node tools/e2e-scope.mjs [--base <브랜치>] [--list]
바뀐 파일(기준 브랜치와의 차이 + 작업 트리 + 추적 안 된 파일)을 agents/sensors/coverage.md §1 표로 스펙 ID에 잇고,
e2e/**/*.spec.ts 중 covers: 헤더가 그 ID를 가진 스펙만 Playwright로 실행한다.
--base  비교 기준(기본 main, 환경변수 E2E_SCOPE_BASE)
--list  실행하지 않고 고른 스펙만 출력
표에 없는 경로가 바뀌면 경고를 내고 전체 실행(yarn e2e)을 권한다. 이름을 바꾼 파일은 옛 경로와 새 경로를 모두 본다.
표의 ID를 covers로 가진 스펙이 없으면 그 ID를 알린다(단위·통합 테스트가 맡는 ID).
종료 코드: Playwright 종료 코드(--list는 0), 고른 스펙이 없고 표에 없는 경로도 없으면 0,
  고른 스펙이 0개인데 표에 없는 경로가 있으면 1(--list 포함, 범위를 정하지 못함), 사용법 오류 2`

const COVERAGE_DOC = 'agents/sensors/coverage.md'
const ALL_SPECS_MARK = '전체'
const SPEC_ID_PATTERN = /^[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*(?:-?\*)?$/

const IGNORED_PATHS = [/^agents\//, /^\.claude\//, /^\.agents\//, /^\.codex\//, /^\.github\//, /^tools\//, /\.md$/, /^\.harness\//]

export const globToRegExp = glob => {
  let source = ''
  for (let index = 0; index < glob.length; index += 1) {
    const char = glob[index]
    if (char === '*' && glob[index + 1] === '*') {
      source += '.*'
      index += 1
    } else if (char === '*') source += '[^/]*'
    else source += char.replace(/[.+?^${}()|[\]\\]/g, '\\$&')
  }
  return new RegExp(`^${source}$`)
}

export const parseCoverageTable = markdown => {
  const section = markdown.split(/^## /m).find(part => part.startsWith('1.')) ?? ''
  const rows = []
  for (const line of section.split('\n')) {
    const cells = line.split('|').map(cell => cell.trim())
    if (cells.length < 4 || !cells[1].includes('`')) continue
    const globs = [...cells[1].matchAll(/`([^`]+)`/g)].map(match => match[1])
    const ids = [...cells[2].matchAll(/`([^`]+)`/g)].map(match => match[1]).filter(value => SPEC_ID_PATTERN.test(value))
    rows.push({ globs, ids, all: cells[2].includes(ALL_SPECS_MARK) && ids.length === 0 })
  }
  return rows
}

export const matchesIdPattern = (pattern, id) => (pattern.endsWith('*') ? id.startsWith(pattern.slice(0, -1)) : pattern === id)

export const readCovers = text => {
  const first = text.split(/\r?\n/).find(line => line.trim() !== '') ?? ''
  const match = first.match(/^\/\/ covers: (.+)$/)
  return match ? match[1].split(',').map(id => id.trim()) : []
}

export const selectSpecs = ({ changedFiles, rows, specs }) => {
  const idPatterns = new Set()
  const unmapped = []
  let all = false
  const directSpecs = new Set()
  for (const file of changedFiles) {
    if (file.endsWith('.spec.ts') && specs.some(spec => spec.path === file)) {
      directSpecs.add(file)
      continue
    }
    const matched = rows.filter(row => row.globs.some(glob => globToRegExp(glob).test(file)))
    if (matched.length === 0) {
      if (!IGNORED_PATHS.some(pattern => pattern.test(file))) unmapped.push(file)
      continue
    }
    for (const row of matched) {
      if (row.all) all = true
      for (const id of row.ids) idPatterns.add(id)
    }
  }
  const ids = [...idPatterns]
  const idsWithoutSpecs = ids.filter(pattern => !specs.some(spec => spec.covers.some(id => matchesIdPattern(pattern, id))))
  const selected = all
    ? specs.map(spec => spec.path)
    : specs
        .filter(spec => directSpecs.has(spec.path) || spec.covers.some(id => ids.some(pattern => matchesIdPattern(pattern, id))))
        .map(spec => spec.path)
  return { specs: selected.sort(), all, unmapped, ids, idsWithoutSpecs }
}

const findSpecFiles = dir => {
  if (!existsSync(dir)) return []
  const out = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...findSpecFiles(path))
    else if (entry.name.endsWith('.spec.ts')) out.push(path)
  }
  return out
}

const git = (root, args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean)

export const listChangedFiles = (root, base) => {
  const files = new Set([
    ...git(root, ['diff', '--name-only', '--no-renames', '-z', `${base}...HEAD`]),
    ...git(root, ['diff', '--name-only', '--no-renames', '-z', 'HEAD']),
    ...git(root, ['ls-files', '--others', '--exclude-standard', '-z']),
  ])
  return [...files].sort()
}

export function run(argv, root = process.cwd()) {
  if (argv.includes('--help') || argv.includes('-h')) return { code: 0, out: HELP }
  const baseIndex = argv.indexOf('--base')
  const base = baseIndex >= 0 ? argv[baseIndex + 1] : (process.env.E2E_SCOPE_BASE ?? 'main')
  if (base === undefined || base.startsWith('--')) return { code: 2, out: `--base에 브랜치 이름이 필요합니다\n${HELP}` }
  const unknown = argv.filter((arg, index) => arg !== '--list' && arg !== '--base' && index !== baseIndex + 1)
  if (unknown.length > 0) return { code: 2, out: `알 수 없는 옵션: ${unknown[0]}\n${HELP}` }

  const rows = parseCoverageTable(readFileSync(join(root, COVERAGE_DOC), 'utf8'))
  const specs = findSpecFiles(join(root, 'e2e')).map(path => ({ path: relative(root, path), covers: readCovers(readFileSync(path, 'utf8')) }))
  const changedFiles = listChangedFiles(root, base)
  const result = selectSpecs({ changedFiles, rows, specs })

  const lines = [
    `기준: ${base}, 바뀐 파일 ${changedFiles.length}개, 스펙 ID 패턴: ${result.ids.join(', ') || '(없음)'}${result.all ? ' + 전체' : ''}`,
  ]
  if (result.unmapped.length > 0) {
    lines.push(`경고: coverage.md 표에 없는 경로 ${result.unmapped.length}개. 표를 고치거나 전체 실행(yarn e2e)을 하세요`)
    lines.push(...result.unmapped.map(file => `  - ${file}`))
  }
  if (result.idsWithoutSpecs.length > 0) {
    lines.push(`알림: covers로 가진 E2E 스펙이 없는 ID ${result.idsWithoutSpecs.join(', ')} — 단위·통합 테스트(coverage.md §2)가 맡는다`)
  }
  lines.push(`고른 스펙 ${result.specs.length}개`, ...result.specs.map(spec => `  - ${spec}`))
  if (result.specs.length === 0 && result.unmapped.length > 0) {
    lines.push('실패: 고른 스펙이 0개인데 표에 없는 경로가 바뀌었다. 범위를 정할 수 없으므로 coverage.md 표를 고치거나 전체 실행(yarn e2e)을 하세요')
    return { code: 1, out: lines.join('\n') }
  }
  if (argv.includes('--list') || result.specs.length === 0) return { code: 0, out: lines.join('\n') }

  process.stdout.write(`${lines.join('\n')}\n`)
  const playwright = spawnSync('yarn', ['playwright', 'test', ...result.specs], { cwd: root, stdio: 'inherit' })
  return { code: playwright.status ?? 1, out: '' }
}

if (import.meta.main) {
  const { code, out } = run(process.argv.slice(2))
  if (out) (code === 0 ? process.stdout : process.stderr).write(`${out}\n`)
  process.exit(code)
}
