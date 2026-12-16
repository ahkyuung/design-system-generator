import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { run } from './cleanup.mjs'

function age(p, days) {
  const t = new Date(Date.now() - days * 86400000)
  utimesSync(p, t, t)
}

test('run: dry-run 은 지우지 않고 --yes 는 대상만 지운다', () => {
  const root = mkdtempSync(join(tmpdir(), 'cl-'))
  mkdirSync(join(root, '.harness/logs'), { recursive: true })
  mkdirSync(join(root, '.harness/skill-evals/old'), { recursive: true })
  mkdirSync(join(root, 'test-results'))
  writeFileSync(join(root, '.harness/logs/old.jsonl'), '')
  writeFileSync(join(root, '.harness/logs/new.jsonl'), '')
  writeFileSync(join(root, '.harness/logs/keep.txt'), '')
  writeFileSync(join(root, '.harness/forbidden-terms.local'), '')
  age(join(root, '.harness/logs/old.jsonl'), 20)
  age(join(root, '.harness/logs/keep.txt'), 99)
  age(join(root, '.harness/skill-evals/old'), 40)
  const dry = run([], root)
  assert.match(dry.out, /dry-run/)
  assert.ok(existsSync(join(root, '.harness/logs/old.jsonl')))
  run(['--yes'], root)
  assert.ok(!existsSync(join(root, '.harness/logs/old.jsonl')))
  assert.ok(!existsSync(join(root, '.harness/skill-evals/old')))
  assert.ok(!existsSync(join(root, 'test-results')))
  for (const k of ['.harness/logs/new.jsonl', '.harness/logs/keep.txt', '.harness/forbidden-terms.local']) assert.ok(existsSync(join(root, k)), k)
  assert.equal(run(['--nope'], root).code, 2)
})
