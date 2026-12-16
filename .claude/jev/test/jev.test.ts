import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { getJudgeMode, judge } from '../src/judge/index.ts'
import { callJev, judgeWithJev, parseJevResponse } from '../src/judge/jev.ts'
import { createFakeFetch, loadFixture, makeTempRoot, NO_NETWORK } from './helpers.ts'

describe('jev 응답 파싱', () => {
  it('정상 응답 → 판정 (신뢰도는 두 질문 중 낮은 값)', () => {
    assert.deepEqual(parseJevResponse(loadFixture('jev-ok.json')), {
      kind: 'feature',
      complexity: 'complex',
      model: 'opus',
      effort: 'high',
      confidence: 0.78,
    })
  })

  it('confidence가 없으면 선택지 확률을 쓴다', () => {
    assert.deepEqual(parseJevResponse(loadFixture('jev-probabilities-only.json')), {
      kind: 'question',
      complexity: 'simple',
      model: 'haiku',
      effort: 'low',
      confidence: 0.7,
    })
  })

  it('형식이 어긋나면 null', () => {
    assert.equal(parseJevResponse(loadFixture('jev-malformed.json')), null)
    assert.equal(parseJevResponse(null), null)
    assert.equal(parseJevResponse('ok'), null)
    assert.equal(parseJevResponse({ answers: [] }), null)
    assert.equal(
      parseJevResponse({ answers: { kind: { choice: 'feature', confidence: 2 }, complexity: { choice: 'simple', confidence: 0.9 } } }),
      null
    )
  })
})

describe('jev 호출', () => {
  it('callJev: POST, Bearer 키, 질문 두 개', async () => {
    const { fetchImpl, calls } = createFakeFetch(() => loadFixture('jev-ok.json'))
    await callJev('버튼 추가', 'test-key', { fetchImpl })
    assert.equal(calls.length, 1)
    assert.equal(calls[0]?.method, 'POST')
    assert.equal(calls[0]?.headers?.authorization, 'Bearer test-key')
    const body = JSON.parse(calls[0]?.body ?? '{}')
    assert.equal(body.state, '버튼 추가')
    assert.deepEqual(Object.keys(body.questions), ['kind', 'complexity'])
    assert.equal(body.questions.kind.type, 'choice')
  })

  it('오류·형식 오류·신뢰도 미달은 실패로 돌려준다', async () => {
    const http500 = createFakeFetch(() => new Response('{}', { status: 500 })).fetchImpl
    assert.deepEqual(await judgeWithJev('p', 'k', { fetchImpl: http500 }), { failure: 'error' })
    assert.deepEqual(await judgeWithJev('p', 'k', { fetchImpl: NO_NETWORK }), { failure: 'error' })
    const malformed = createFakeFetch(() => loadFixture('jev-malformed.json')).fetchImpl
    assert.deepEqual(await judgeWithJev('p', 'k', { fetchImpl: malformed }), { failure: 'malformed' })
    const lowConfidence = createFakeFetch(() => loadFixture('jev-low-confidence.json')).fetchImpl
    assert.deepEqual(await judgeWithJev('p', 'k', { fetchImpl: lowConfidence }), { failure: 'low-confidence' })
  })

  it('callJev: 보내기 전에 비밀 값을 가리고, 가린 뒤 앞 4000자만 보낸다', async () => {
    const { fetchImpl, calls } = createFakeFetch(() => loadFixture('jev-ok.json'))
    const prompt = `${'가'.repeat(10)} postgres://u:fakepass@db.example.com/x JEV_API_KEY=fakekeyvalue ${'나'.repeat(5000)}`
    await callJev(prompt, 'test-key', { fetchImpl })
    const state = JSON.parse(calls[0]?.body ?? '{}').state as string
    assert.ok(!state.includes('fakepass'))
    assert.ok(!state.includes('fakekeyvalue'))
    assert.match(state, /\[가림:접속정보\]/)
    assert.equal(state.length, 4000)
  })

  it('시간 초과는 실패로 돌려준다', async () => {
    const slowFetch = (_input: string | URL | Request, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(new Error('aborted'))))
    assert.deepEqual(await judgeWithJev('p', 'k', { fetchImpl: slowFetch, timeoutMs: 20 }), { failure: 'error' })
  })
})

describe('judge: 모드 선택', () => {
  it('키가 없으면 네트워크 없이 claude 모드', async () => {
    const result = await judge('버튼 컴포넌트 추가', { root: makeTempRoot(), env: {}, fetchImpl: NO_NETWORK })
    assert.equal(result.mode, 'claude')
    assert.ok(result.mode === 'claude' && result.fallbackReason === 'no-key' && !result.hasKey)
  })

  it('키가 있어도 JEV_SEND_PROMPT=1이 아니면 프롬프트를 보내지 않고 claude 모드', async () => {
    for (const env of [{ JEV_API_KEY: 'k' }, { JEV_API_KEY: 'k', JEV_SEND_PROMPT: '0' }, { JEV_API_KEY: 'k', JEV_SEND_PROMPT: 'true' }]) {
      const result = await judge('버튼 컴포넌트 추가', { root: makeTempRoot(), env, fetchImpl: NO_NETWORK })
      assert.ok(result.mode === 'claude' && result.hasKey && result.fallbackReason === 'not-opted-in', JSON.stringify(env))
    }
    assert.equal(getJudgeMode(makeTempRoot(), { JEV_API_KEY: 'k' }), 'claude')
    assert.equal(getJudgeMode(makeTempRoot(), { JEV_API_KEY: 'k', JEV_SEND_PROMPT: '1' }), 'jev')
  })

  it('키가 있고 JEV_SEND_PROMPT=1이고 jev가 답하면 jev 모드', async () => {
    const { fetchImpl } = createFakeFetch(() => loadFixture('jev-ok.json'))
    const result = await judge('버튼 컴포넌트 추가', { root: makeTempRoot(), env: { JEV_API_KEY: 'k', JEV_SEND_PROMPT: '1' }, fetchImpl })
    assert.equal(result.mode, 'jev')
  })

  it('키가 있어도 형식 오류면 claude 모드로 내려간다', async () => {
    const { fetchImpl } = createFakeFetch(() => loadFixture('jev-malformed.json'))
    const result = await judge('버튼 컴포넌트 추가', { root: makeTempRoot(), env: { JEV_API_KEY: 'k', JEV_SEND_PROMPT: '1' }, fetchImpl })
    assert.ok(result.mode === 'claude' && result.hasKey && result.fallbackReason === 'malformed')
  })
})
