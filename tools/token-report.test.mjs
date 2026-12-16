import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { aggregate, parseTranscript, run } from './token-report.mjs'

const line = (id, model, day, side = false) =>
  JSON.stringify({
    timestamp: `${day}T10:00:00Z`,
    sessionId: 's1',
    isSidechain: side,
    message: { id, model, usage: { input_tokens: 1, output_tokens: 2, cache_creation_input_tokens: 3, cache_read_input_tokens: 4 } },
  })

test('parseTranscript: 중복 id 제거, 알 수 없는 줄 무시', () => {
  const recs = parseTranscript(
    [line('m1', 'opus', '2026-12-15'), line('m1', 'opus', '2026-12-15'), 'garbage', '{"type":"user"}', line('m2', 'haiku', '2026-12-14', true)].join(
      '\n'
    ),
    'f'
  )
  assert.equal(recs.length, 2)
})

test('aggregate: 모델·날짜·sidechain 합산, 기간 필터', () => {
  const recs = parseTranscript(
    [line('m1', 'opus', '2026-12-15'), line('m2', 'haiku', '2026-12-14', true), line('m3', 'opus', '2026-01-01')].join('\n'),
    'f'
  )
  const a = aggregate(recs, '2026-12-01')
  assert.equal(a.byModel.opus.output, 2)
  assert.equal(a.byModel.opus.messages, 1)
  assert.equal(a.sidechain.messages, 1)
  assert.deepEqual(Object.keys(a.byDay).sort(), ['2026-12-14', '2026-12-15'])
})

test('run: 기록 없음/--json/옵션 오류', () => {
  const root = '/tmp/some-proj'
  const home = mkdtempSync(join(tmpdir(), 'tr-'))
  assert.match(run([], root, home).out, /세션 기록 없음/)
  mkdirSync(join(home, '.claude/projects/-tmp-some-proj'), { recursive: true })
  const today = new Date().toISOString().slice(0, 10)
  writeFileSync(join(home, '.claude/projects/-tmp-some-proj/s1.jsonl'), `${line('m1', 'opus', today)}\n`)
  assert.equal(JSON.parse(run(['--json'], root, home).out).byModel.opus.input, 1)
  assert.equal(run(['--days', 'x'], root, home).code, 2)
})
