import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { lintSpec, run } from './e2e-lint.mjs'

const ids = new Set(['WEB-01', 'E2E-GEN-01'])

test('lintSpec: 올바른 헤더는 통과', () => {
  assert.deepEqual(lintSpec("\n// covers: WEB-01, E2E-GEN-01\nimport x from 'y'\n", ids), [])
})

test('lintSpec: 헤더 누락·모르는 ID', () => {
  assert.match(lintSpec("import x from 'y'\n", ids)[0].msg, /covers/)
  assert.match(lintSpec('// covers: WEB-99\n', ids)[0].msg, /WEB-99/)
})

test('lintSpec: 금지 API', () => {
  const src = [
    '// covers: WEB-01',
    'await page.waitForTimeout(10)',
    "await page.waitForLoadState('networkidle')",
    'test.only("a", () => {})',
    "page.locator('css=.a')",
    "page.locator('xpath=//a')",
    'page.getByRole("b").nth(2)',
  ].join('\n')
  assert.equal(lintSpec(src, ids).length, 6)
})

test('run: e2e 폴더 없으면 E2E 없음', () => {
  const root = mkdtempSync(join(tmpdir(), 'e2e-'))
  assert.deepEqual(run([], root), { code: 0, out: 'E2E 없음' })
  mkdirSync(join(root, 'agents/guides/domain'), { recursive: true })
  writeFileSync(join(root, 'agents/guides/domain/web.md'), 'WEB-01 설명')
  mkdirSync(join(root, 'e2e/web'), { recursive: true })
  writeFileSync(join(root, 'e2e/web/a.spec.ts'), 'test.only(1)\n')
  assert.equal(run([], root).code, 1)
})

test('lintSpec: .first()·.last()도 위치 기반 셀렉터로 잡는다', () => {
  const src = ['// covers: WEB-01', "page.getByRole('row').first()", "page.getByRole('row').last()"].join('\n')
  assert.deepEqual(
    lintSpec(src, ids).map(problem => problem.line),
    [2, 3]
  )
})

test('lintSpec: 바로 윗줄 주석에 순서를 단언하는 이유가 있으면 위치 기반 셀렉터를 허용한다', () => {
  const src = ['// covers: WEB-01', '// 행 순서 자체가 단언 대상이다 (WEB-05 정렬)', "expect(page.getByRole('row').first()).toHaveText('a')"].join(
    '\n'
  )
  assert.deepEqual(lintSpec(src, ids), [])
})
