import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it } from 'node:test'

import { buildRubricText } from '../src/judge/rubric.ts'
import { loadLastJudgement } from '../src/lib/state.ts'
import { ADVISORY_NOTE, handleUserPrompt, shouldSkipPrompt } from '../src/router.ts'
import { createFakeFetch, loadFixture, makeTempRoot, NO_NETWORK } from './helpers.ts'

const PROMPT = '팔레트 생성 로직에 무채색 입력 처리를 추가해줘'

const getContext = (output: Record<string, unknown> | null): string => {
  assert.ok(output)
  const specific = output.hookSpecificOutput as Record<string, unknown>
  assert.equal(specific.hookEventName, 'UserPromptSubmit')
  assert.equal(typeof specific.additionalContext, 'string')
  assert.deepEqual(Object.keys(output), ['hookSpecificOutput'], 'decision을 내지 않는다')
  return String(specific.additionalContext)
}

describe('router', () => {
  it('짧은 요청과 슬래시 명령은 건너뛴다', async () => {
    assert.equal(shouldSkipPrompt('ㅇㅇ'), true)
    assert.equal(shouldSkipPrompt('  계속  '), true)
    assert.equal(shouldSkipPrompt('/compact 요약해줘'), true)
    assert.equal(shouldSkipPrompt(PROMPT), false)
    const root = makeTempRoot()
    assert.equal(await handleUserPrompt({ prompt: '/clear' }, { root, env: {}, fetchImpl: NO_NETWORK }), null)
  })

  it('claude 모드: 기준표를 주입하고 hasKey=false만 기록한다', async () => {
    const root = makeTempRoot()
    const output = await handleUserPrompt({ prompt: PROMPT, session_id: 's1' }, { root, env: {}, fetchImpl: NO_NETWORK })
    assert.equal(getContext(output), buildRubricText())
    const log = readFileSync(join(root, '.harness/logs/router.jsonl'), 'utf8')
      .trim()
      .split('\n')
      .map(line => JSON.parse(line))
    assert.equal(log.at(-1).mode, 'claude')
    assert.equal(log.at(-1).hasKey, false)
    assert.equal(log.at(-1).prompt, undefined, '요청 본문은 남기지 않는다')
    assert.equal(loadLastJudgement(root)?.mode, 'claude')
  })

  it('jev 모드: 1~3줄 판정 + 권고 문구, 키 값은 로그에 없다', async () => {
    const root = makeTempRoot()
    const { fetchImpl } = createFakeFetch(() => loadFixture('jev-ok.json'))
    const output = await handleUserPrompt(
      { prompt: PROMPT, session_id: 's1' },
      { root, env: { JEV_API_KEY: 'secret-value-123', JEV_SEND_PROMPT: '1' }, fetchImpl }
    )
    const lines = getContext(output).split('\n')
    assert.ok(lines.length >= 1 && lines.length <= 3)
    assert.match(lines[0] ?? '', /feature · 복잡도 complex · 권장 opus\/high \(신뢰도 0\.78\)/)
    assert.match(lines[1] ?? '', /AGENTS\.md 행: .*agents\/guides\/workflow\.md/)
    assert.equal(lines.at(-1), ADVISORY_NOTE)
    const rawLog = readFileSync(join(root, '.harness/logs/router.jsonl'), 'utf8')
    assert.ok(!rawLog.includes('secret-value-123'))
    assert.equal(JSON.parse(rawLog.trim()).hasKey, true)
    assert.equal(loadLastJudgement(root)?.judgement?.model, 'opus')
  })

  it('jev가 실패하면 claude 모드 기준표로 내려간다', async () => {
    const root = makeTempRoot()
    const output = await handleUserPrompt({ prompt: PROMPT }, { root, env: { JEV_API_KEY: 'k', JEV_SEND_PROMPT: '1' }, fetchImpl: NO_NETWORK })
    assert.equal(getContext(output), buildRubricText())
  })

  it('키만 있고 JEV_SEND_PROMPT=1이 없으면 외부로 보내지 않고 기준표를 주입한다', async () => {
    const root = makeTempRoot()
    const output = await handleUserPrompt({ prompt: PROMPT }, { root, env: { JEV_API_KEY: 'k' }, fetchImpl: NO_NETWORK })
    assert.equal(getContext(output), buildRubricText())
    const log = JSON.parse(readFileSync(join(root, '.harness/logs/router.jsonl'), 'utf8').trim())
    assert.equal(log.fallbackReason, 'not-opted-in')
    assert.equal(log.hasKey, true)
  })
})
