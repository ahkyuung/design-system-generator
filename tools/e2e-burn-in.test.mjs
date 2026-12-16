import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { defaultRounds, parseArgs, toBurnInRuns } from './e2e-burn-in.mjs'

test('parseArgs: 스펙 경로와 --rounds, --base', () => {
  assert.deepEqual(parseArgs(['e2e/a.spec.ts', '--rounds', '3', '--base', 'dev']), { rounds: 3, base: 'dev', specs: ['e2e/a.spec.ts'] })
})

test('parseArgs: 잘못된 값은 error', () => {
  assert.match(parseArgs(['--rounds', '0']).error, /1 이상/)
  assert.match(parseArgs(['--rounds']).error, /값이 필요/)
  assert.match(parseArgs(['--what']).error, /알 수 없는 옵션/)
})

test('toBurnInRuns: 회차마다 순차 1번, 병렬 1번. 첫 실행만 playwright webServer가 빌드하고 나머지는 그 빌드를 다시 쓴다', () => {
  assert.deepEqual(toBurnInRuns(['e2e/a.spec.ts'], 2), [
    { args: ['playwright', 'test', 'e2e/a.spec.ts', '--repeat-each=2', '--workers=1'], env: {} },
    { args: ['playwright', 'test', 'e2e/a.spec.ts', '--repeat-each=2'], env: { E2E_SKIP_BUILD: '1' } },
    { args: ['playwright', 'test', 'e2e/a.spec.ts', '--repeat-each=2', '--workers=1'], env: { E2E_SKIP_BUILD: '1' } },
    { args: ['playwright', 'test', 'e2e/a.spec.ts', '--repeat-each=2'], env: { E2E_SKIP_BUILD: '1' } },
  ])
})

test('burn-in은 playwright.config.ts webServer 밖에서 따로 빌드하지 않는다(빌드 환경을 yarn e2e와 같게)', () => {
  const source = readFileSync(new URL('./e2e-burn-in.mjs', import.meta.url), 'utf8')
  assert.doesNotMatch(source, /'build'/)
})

test('defaultRounds: e2e/_support/가 바뀌면 3회', () => {
  assert.equal(defaultRounds(['e2e/_support/fixtures.ts', 'x']), 3)
  assert.equal(defaultRounds(['e2e/report/a.spec.ts']), 1)
})
