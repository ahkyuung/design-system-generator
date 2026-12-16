import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { run } from './run.mjs'

const here = dirname(fileURLToPath(import.meta.url))

test('--live 는 --yes 없이 호출하지 않고 경고만 낸다', () => {
  const r = run(['--live', '--skill', 'task-work'])
  assert.equal(r.code, 1)
  assert.match(r.out, /비용/)
  assert.equal(run(['--live']).code, 2)
  assert.equal(run(['--x']).code, 2)
})

test('router 케이스 형식', () => {
  const dir = join(here, 'cases/router')
  const files = readdirSync(dir).filter(n => n.endsWith('.json'))
  assert.ok(files.length >= 12)
  for (const f of files) {
    const c = JSON.parse(readFileSync(join(dir, f), 'utf8'))
    assert.ok(c.id && c.prompt && ['opus', 'sonnet', 'haiku'].includes(c.label), f)
  }
})
