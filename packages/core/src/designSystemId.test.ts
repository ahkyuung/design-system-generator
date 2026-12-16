import { describe, expect, it } from 'vitest'

import { createDesignSystemId, isDesignSystemId, toSortedJson } from './designSystemId'
import { normalizeInput } from './input'

const FINANCE_KR_INPUT = normalizeInput({ brandColor: '#2563eb', name: 'acme-bank', domain: 'finance', priceConvention: 'kr' })
const DIGEST = '0123456789abcdef'.repeat(4)

const createRecordingHash = (digest = DIGEST) => {
  const texts: string[] = []
  const hash = async (text: string) => {
    texts.push(text)
    return digest
  }
  return { hash, texts }
}

describe('toSortedJson (API-02)', () => {
  it('객체 키를 재귀적으로 정렬하고 공백 없이 쓴다', () => {
    const value = { b: 1, a: { d: [3, { z: true, y: null }], c: 'x' } }

    const json = toSortedJson(value)

    expect(json).toBe('{"a":{"c":"x","d":[3,{"y":null,"z":true}]},"b":1}')
  })

  it('키 순서만 다른 두 객체는 같은 문자열이 된다', () => {
    const json = toSortedJson({ name: 'a', brandColor: '#000000' })

    expect(json).toBe(toSortedJson({ brandColor: '#000000', name: 'a' }))
  })

  it('값이 undefined인 키는 뺀다', () => {
    const json = toSortedJson({ a: 1, b: undefined })

    expect(json).toBe('{"a":1}')
  })
})

describe('createDesignSystemId (API-02, P-02)', () => {
  it('정규화된 입력의 정렬된 JSON + "|" + 생성기 주 버전을 해시한다', async () => {
    const { hash, texts } = createRecordingHash()

    await createDesignSystemId(FINANCE_KR_INPUT, hash)

    expect(texts).toEqual(['{"brandColor":"#2563eb","domain":"finance","name":"acme-bank","priceConvention":"kr","radius":"md"}|1'])
  })

  it('다이제스트의 앞 16자를 ID로 쓴다', async () => {
    const { hash } = createRecordingHash()

    const id = await createDesignSystemId(FINANCE_KR_INPUT, hash)

    expect(id).toBe('0123456789abcdef')
    expect(isDesignSystemId(id)).toBe(true)
  })

  it('키 순서가 다른 같은 내용이면 같은 문자열을 해시한다', async () => {
    const reordered = { radius: 'md', priceConvention: 'kr', domain: 'finance', name: 'acme-bank', brandColor: '#2563eb' } as const
    const first = createRecordingHash()
    const second = createRecordingHash()

    await createDesignSystemId(FINANCE_KR_INPUT, first.hash)
    await createDesignSystemId(reordered, second.hash)

    expect(second.texts).toEqual(first.texts)
  })

  it('정규화 전 값(대문자 hex)이 들어와도 정규화한 값으로 해시한다', async () => {
    const first = createRecordingHash()
    const second = createRecordingHash()

    await createDesignSystemId(FINANCE_KR_INPUT, first.hash)
    await createDesignSystemId({ ...FINANCE_KR_INPUT, brandColor: '#2563EB' }, second.hash)

    expect(second.texts).toEqual(first.texts)
  })

  it.each([
    ['짧은 다이제스트', 'abc'],
    ['대문자 다이제스트', 'ABCDEF0123456789ABCDEF'],
    ['16진수가 아닌 다이제스트', 'z'.repeat(64)],
  ])('해시가 %s를 돌려주면 던진다', async (_label, digest) => {
    const { hash } = createRecordingHash(digest)

    await expect(createDesignSystemId(FINANCE_KR_INPUT, hash)).rejects.toThrow('해시 함수는 16진수 소문자 다이제스트를 돌려줘야 합니다')
  })
})

describe('isDesignSystemId (API-02, API-04)', () => {
  it.each([
    ['0123456789abcdef', true],
    ['0123456789ABCDEF', false],
    ['0123456789abcde', false],
    ['0123456789abcdef0', false],
    ['0123456789abcdeg', false],
    ['', false],
  ])('%s이면 %s다', (id, expected) => {
    expect(isDesignSystemId(id)).toBe(expected)
  })
})
