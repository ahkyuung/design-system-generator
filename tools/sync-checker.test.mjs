import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'

import { run, SOURCE_PATH, TARGET_PATH, toConstantModule } from './sync-checker.mjs'

test('toConstantModule: 생성물 머리 주석과 원본 그대로의 문자열 상수', () => {
  const source = '// @ts-check\nconst a = \'따옴표 "섞임" \\\\ 역슬래시\'\n'
  const moduleText = toConstantModule(source)
  assert.match(moduleText, /^\/\/ 생성물 — 직접 수정 금지 \(yarn sync:checker\)/)
  const literal = moduleText.match(/^export const CHECK_DESIGN_RULES_MJS = (.*)$/m)?.[1] ?? ''
  assert.equal(JSON.parse(literal), source)
})

test('run: 어긋남 → check 실패 → 생성 → check 통과', () => {
  const root = mkdtempSync(join(tmpdir(), 'sc-'))
  mkdirSync(dirname(join(root, SOURCE_PATH)), { recursive: true })
  mkdirSync(dirname(join(root, TARGET_PATH)), { recursive: true })
  writeFileSync(join(root, SOURCE_PATH), '// @ts-check\n')
  assert.equal(run(['--check'], root).code, 1)
  assert.equal(run([], root).code, 0)
  assert.equal(run(['--check'], root).code, 0)
  assert.equal(readFileSync(join(root, TARGET_PATH), 'utf8'), toConstantModule('// @ts-check\n'))
  assert.equal(run(['--zzz'], root).code, 2)
})

test('저장소의 생성 파일이 checker 원본과 일치한다', () => {
  assert.equal(run(['--check']).code, 0)
})
