import assert from 'node:assert/strict'
import { test } from 'node:test'

import { STEPS, summarize } from './harness-check.mjs'

test('summarize: 실패가 있으면 1, skip 은 무시', () => {
  assert.equal(summarize([{ status: 'pass' }, { status: 'skip' }]).code, 0)
  assert.deepEqual(summarize([{ status: 'pass' }, { status: 'fail' }]), { failed: 1, code: 1 })
})

test('STEPS: 8단계, 스크립트 경로는 tools/ 아래', () => {
  assert.equal(STEPS.length, 8)
  for (const s of STEPS.filter(s => s.script)) assert.match(s.script, /^tools\//)
})
