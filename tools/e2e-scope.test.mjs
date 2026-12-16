import assert from 'node:assert/strict'
import { test } from 'node:test'

import { globToRegExp, matchesIdPattern, parseCoverageTable, readCovers, selectSpecs } from './e2e-scope.mjs'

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
