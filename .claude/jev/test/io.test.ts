import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it } from 'node:test'

import type { THookResult } from '../src/lib/io.ts'
import { executeHook } from '../src/lib/io.ts'
import { makeTempRoot } from './helpers.ts'

const runWith = async (handler: () => Promise<THookResult> | THookResult, options: Parameters<typeof executeHook>[3] = {}) => {
  const root = makeTempRoot()
  const written: THookResult[] = []
  await executeHook('test-hook', handler, { root, readInput: async () => '{"a":1}', write: result => written.push(result) }, options)
  return { root, written }
}

const readErrors = (root: string): Record<string, unknown>[] =>
  readFileSync(join(root, '.harness/logs/errors.jsonl'), 'utf8')
    .trim()
    .split('\n')
    .map(line => JSON.parse(line))

describe('executeHook', () => {
  it('정상 결과는 그대로 한 번 쓴다', async () => {
    const { written } = await runWith(() => ({ ok: true }), { onFailure: () => 'fail' })
    assert.deepEqual(written, [{ ok: true }])
  })

  it('onFailure가 없으면 예외에도 출력 없이 끝난다(fail-open)', async () => {
    const { root, written } = await runWith(() => {
      throw new Error('boom')
    })
    assert.deepEqual(written, [undefined])
    assert.equal(readErrors(root).at(-1)?.message, 'boom')
  })

  it('onFailure가 있으면 예외 때 그 결과를 쓴다(fail-closed)', async () => {
    const { written } = await runWith(
      () => {
        throw new Error('boom')
      },
      { onFailure: failure => `closed:${failure}` }
    )
    assert.deepEqual(written, ['closed:error'])
  })

  it('제한 시간 안에 끝나지 않으면 timeout으로 onFailure 결과를 한 번만 쓴다', async () => {
    let finish: (value: THookResult) => void = () => {}
    const pending = new Promise<THookResult>(resolve => {
      finish = resolve
    })
    const { root, written } = await runWith(() => pending, { deadlineMs: 20, onFailure: failure => `closed:${failure}` })
    finish({ late: true })
    await pending
    assert.deepEqual(written, ['closed:timeout'])
    assert.match(String(readErrors(root).at(-1)?.message), /deadline 20ms/)
  })
})
