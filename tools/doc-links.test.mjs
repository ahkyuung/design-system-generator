import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { extractRefs, ignorable, run } from './doc-links.mjs'

test('extractRefs: 링크와 백틱 경로, 코드 펜스 안은 제외', () => {
  const refs = extractRefs('see [a](b.md#x) and `agents/x.md` and `src/y`\n```\n[z](nope.md)\n```\n')
  assert.deepEqual(
    refs.map(r => r.target),
    ['b.md#x', 'agents/x.md']
  )
})

test('ignorable: URL, 글롭, 플레이스홀더', () => {
  for (const t of ['https://a.b', 'mailto:a@b', '#top', 'agents/*.md', 'tools/<name>.mjs']) assert.ok(ignorable(t), t)
  assert.ok(!ignorable('agents/a.md'))
})

test('run: 누락 보고', () => {
  const root = mkdtempSync(join(tmpdir(), 'dl-'))
  mkdirSync(join(root, 'agents'))
  writeFileSync(join(root, 'agents/ok.md'), '# ok\n')
  writeFileSync(join(root, 'README.md'), '[ok](agents/ok.md) `agents/ok.md` [bad](agents/gone.md#a) `tools/gone.mjs`\n')
  const r = run([], root)
  assert.equal(r.code, 1)
  assert.match(r.out, /README\.md:1: 없는 경로 agents\/gone\.md#a/)
  assert.match(r.out, /tools\/gone\.mjs/)
  assert.ok(!r.out.includes('agents/ok.md'))
})
