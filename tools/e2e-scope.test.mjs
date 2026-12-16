import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, renameSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'

import { globToRegExp, listChangedFiles, matchesIdPattern, parseCoverageTable, readCovers, run, selectSpecs } from './e2e-scope.mjs'

const COVERAGE = `# 커버리지 지도

## 1. 경로 → 스펙 ID

| 경로 (glob) | 스펙 ID |
|---|---|
| \`packages/core/src/input.ts\` | \`INPUT-*\` |
| \`apps/web/src/features/report/**\` | \`WEB-05\` |
| \`e2e/_support/**\` | 전체 E2E (burn-in 3회) |

## 2. 스펙 ID → 테스트

| \`INPUT-*\` | 무시 | \`E2E-GEN-01\` |
`

const SPECS = [
  { path: 'e2e/generator/validate-input.spec.ts', covers: ['E2E-GEN-01', 'INPUT-01', 'WEB-01'] },
  { path: 'e2e/report/contrast-report.spec.ts', covers: ['E2E-RPT-01', 'WEB-05'] },
  { path: 'e2e/export/install-commands.spec.ts', covers: ['E2E-EXP-03', 'WEB-06'] },
]

test('globToRegExp: ** 는 여러 단계, * 는 한 단계', () => {
  assert.ok(globToRegExp('apps/web/src/features/report/**').test('apps/web/src/features/report/components/ContrastReport.tsx'))
  assert.ok(globToRegExp('apps/*/x.ts').test('apps/web/x.ts'))
  assert.equal(globToRegExp('apps/*/x.ts').test('apps/web/src/x.ts'), false)
  assert.equal(globToRegExp('a.ts').test('aXts'), false)
})

test('parseCoverageTable: §1 표만 읽고 "전체" 행을 표시한다', () => {
  const rows = parseCoverageTable(COVERAGE)
  assert.deepEqual(rows, [
    { globs: ['packages/core/src/input.ts'], ids: ['INPUT-*'], all: false },
    { globs: ['apps/web/src/features/report/**'], ids: ['WEB-05'], all: false },
    { globs: ['e2e/_support/**'], ids: [], all: true },
  ])
})

test('matchesIdPattern, readCovers', () => {
  assert.ok(matchesIdPattern('INPUT-*', 'INPUT-01'))
  assert.ok(matchesIdPattern('DS*', 'DS004'))
  assert.equal(matchesIdPattern('API-05', 'API-050'), false)
  assert.deepEqual(readCovers('\n// covers: E2E-GEN-01, WEB-01\nimport x'), ['E2E-GEN-01', 'WEB-01'])
  assert.deepEqual(readCovers('import x'), [])
})

test('selectSpecs: 바뀐 경로의 ID를 covers로 가진 스펙만 고른다', () => {
  const rows = parseCoverageTable(COVERAGE)
  const result = selectSpecs({ changedFiles: ['packages/core/src/input.ts', 'agents/guides/x.md'], rows, specs: SPECS })
  assert.deepEqual(result.specs, ['e2e/generator/validate-input.spec.ts'])
  assert.deepEqual(result.unmapped, [])
})

test('selectSpecs: 바뀐 스펙 파일은 그대로 고르고, 표에 없는 코드 경로는 unmapped로 알린다', () => {
  const rows = parseCoverageTable(COVERAGE)
  const result = selectSpecs({ changedFiles: ['e2e/export/install-commands.spec.ts', 'apps/web/src/unknown.ts'], rows, specs: SPECS })
  assert.deepEqual(result.specs, ['e2e/export/install-commands.spec.ts'])
  assert.deepEqual(result.unmapped, ['apps/web/src/unknown.ts'])
})

test('selectSpecs: "전체" 행 경로가 바뀌면 모든 스펙', () => {
  const rows = parseCoverageTable(COVERAGE)
  const result = selectSpecs({ changedFiles: ['e2e/_support/fixtures.ts'], rows, specs: SPECS })
  assert.equal(result.all, true)
  assert.equal(result.specs.length, SPECS.length)
})

test('selectSpecs: 표의 ID를 covers로 가진 스펙이 없으면 idsWithoutSpecs로 알린다', () => {
  const rows = [...parseCoverageTable(COVERAGE), { globs: ['packages/core/src/designSystemId.ts'], ids: ['API-02'], all: false }]
  const result = selectSpecs({ changedFiles: ['packages/core/src/designSystemId.ts'], rows, specs: SPECS })
  assert.deepEqual(result.specs, [])
  assert.deepEqual(result.idsWithoutSpecs, ['API-02'])
})

function makeRepo(files) {
  const root = mkdtempSync(join(tmpdir(), 'scope-'))
  const sh = (...args) => execFileSync('git', args, { cwd: root, stdio: 'pipe' })
  sh('init', '-q', '-b', 'main')
  sh('config', 'user.email', 'test@example.com')
  sh('config', 'user.name', 'test')
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), body)
  }
  sh('add', '-A')
  sh('commit', '-q', '-m', 'init')
  sh('checkout', '-q', '-b', 'work')
  return { root, sh }
}

const REPO_FILES = {
  'agents/sensors/coverage.md': COVERAGE,
  'packages/core/src/input.ts': 'export const a = 1\n',
  'e2e/generator/validate-input.spec.ts': '// covers: E2E-GEN-01, INPUT-01\n',
}

test('listChangedFiles: 이름을 바꾼 파일은 옛 경로도 바뀐 파일로 본다', () => {
  const { root, sh } = makeRepo(REPO_FILES)
  renameSync(join(root, 'packages/core/src/input.ts'), join(root, 'packages/core/src/renamed.ts'))
  sh('add', '-A')
  sh('commit', '-q', '-m', 'rename')
  const files = listChangedFiles(root, 'main')
  assert.ok(files.includes('packages/core/src/input.ts'), files.join(','))
  assert.ok(files.includes('packages/core/src/renamed.ts'), files.join(','))
})

test('listChangedFiles: 한글 경로를 따옴표 없이 그대로 돌려준다', () => {
  const { root } = makeRepo(REPO_FILES)
  writeFileSync(join(root, '한글.ts'), 'x\n')
  assert.deepEqual(listChangedFiles(root, 'main'), ['한글.ts'])
})

test('run --list: 고른 스펙이 0개인데 표에 없는 경로가 바뀌었으면 1로 끝나고 전체 실행을 권한다', () => {
  const { root } = makeRepo(REPO_FILES)
  mkdirSync(join(root, 'apps/web/src'), { recursive: true })
  writeFileSync(join(root, 'apps/web/src/unknown.ts'), 'x\n')
  const result = run(['--list'], root)
  assert.equal(result.code, 1, result.out)
  assert.match(result.out, /apps\/web\/src\/unknown\.ts/)
  assert.match(result.out, /yarn e2e/)
})

test('run --list: 바뀐 경로가 모두 문서·하네스면 0', () => {
  const { root } = makeRepo(REPO_FILES)
  writeFileSync(join(root, 'agents/x.md'), 'x\n')
  assert.equal(run(['--list'], root).code, 0)
})
