import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { MODEL_MAP, run, toToml } from './sync-agents.mjs'

test('toToml: 모델 매핑과 헤더', () => {
  const t = toToml({ name: 'a', description: '설명 "인용"', model: 'opus', tools: 'Read, Grep', body: '본문\n' })
  assert.match(t, /^# 생성물 — 직접 수정 금지 \(yarn sync:agents\)/)
  assert.match(t, /model = "gpt-5\.2"/)
  assert.match(t, /model_reasoning_effort = "high"/)
  assert.match(t, /description = "설명 \\"인용\\""/)
  assert.match(t, /developer_instructions = '''\n본문\n'''/)
  assert.equal(MODEL_MAP.haiku.effort, 'low')
})

test('run: 생성 → check 통과 → 변조 시 check 실패', () => {
  const root = mkdtempSync(join(tmpdir(), 'sa-'))
  mkdirSync(join(root, '.claude/skills/foo'), { recursive: true })
  mkdirSync(join(root, '.claude/agents'), { recursive: true })
  writeFileSync(join(root, '.claude/skills/foo/SKILL.md'), '---\nname: foo\ndescription: d\n---\n본문\n')
  writeFileSync(join(root, '.claude/skills/foo/extra.md'), 'x')
  writeFileSync(join(root, '.claude/agents/rev.md'), '---\nname: rev\ndescription: 리뷰어\nmodel: sonnet\ntools: Read\n---\n지침\n')
  assert.equal(run(['--check'], root).code, 1)
  assert.equal(run([], root).code, 0)
  assert.equal(run(['--check'], root).code, 0)
  assert.match(readFileSync(join(root, '.codex/agents/rev.toml'), 'utf8'), /effort = "medium"/)
  assert.ok(readFileSync(join(root, '.codex/config.toml'), 'utf8').includes('AGENTS.md'))
  writeFileSync(join(root, '.agents/skills/foo/extra.md'), 'changed')
  const r = run(['--check'], root)
  assert.equal(r.code, 1)
  assert.match(r.out, /extra\.md/)
  assert.equal(run(['--zzz'], root).code, 2)
})
