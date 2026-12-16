import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import type { THookInput } from '../src/lib/io.ts'
import { formatStatusLine, readStatusInput } from '../src/statusline.ts'
import { loadFixture } from './helpers.ts'

describe('statusline', () => {
  it('전체 형식', () => {
    const parsed = readStatusInput(loadFixture('statusline-input.json') as THookInput)
    assert.equal(
      formatStatusLine({ branch: 'feat/t2-core', mode: 'claude', model: parsed.model, contextPercent: parsed.contextPercent }),
      'feat/t2-core · jev:claude · Opus · ctx 43%'
    )
  })

  it('없는 값은 칸을 뺀다', () => {
    const parsed = readStatusInput({ model: {}, context_window: { used_percentage: null } })
    assert.deepEqual(parsed, { model: undefined, contextPercent: undefined, cwd: undefined, projectDir: undefined })
    assert.equal(formatStatusLine({ mode: 'jev', ...parsed }), 'jev:jev')
    assert.equal(formatStatusLine({ mode: 'claude', ...readStatusInput(null) }), 'jev:claude')
  })

  it('display_name이 없으면 model.id', () => {
    assert.equal(readStatusInput({ model: { id: 'claude-sonnet-x' } }).model, 'claude-sonnet-x')
  })
})
