import { describe, expect, it } from 'vitest'

import { generate } from '../generate'
import { CORE_TOKEN_NAMES, FINANCE_TOKEN_NAMES } from '../tokens.constant'
import { designRulesJson } from './designRulesJson'

const FINANCE_KR_INPUT = { brandColor: '#2563eb', name: 'acme-bank', domain: 'finance', priceConvention: 'kr' } as const
const GENERAL_INPUT = { brandColor: '#2563eb', name: 'acme-shop' } as const

// OUT-05 예시의 키와 CHK-03 표의 기본 등급을 옮겨 적음
const SPEC_KEYS = ['version', 'include', 'exclude', 'tokens', 'rules']
const SPEC_RULES = { DS001: 'error', DS002: 'error', DS003: 'error', DS004: 'warn', DS005: 'error', DS006: 'warn', DS007: 'error' }

describe('designRulesJson (OUT-05)', () => {
  it('JSON.parse할 수 있고 OUT-05의 키를 그 순서대로 모두 가진다', () => {
    const result = generate(FINANCE_KR_INPUT)

    const parsed = JSON.parse(designRulesJson(result))

    expect(Object.keys(parsed)).toEqual(SPEC_KEYS)
  })

  it('include·exclude·version은 OUT-05 기본값이다', () => {
    const result = generate(GENERAL_INPUT)

    const parsed = JSON.parse(designRulesJson(result))

    expect(parsed.version).toBe(1)
    expect(parsed.include).toEqual(['src/**/*.{tsx,jsx}'])
    expect(parsed.exclude).toEqual(['src/components/ui/**'])
  })

  it('배포 주소가 들어가는 $schema 키를 넣지 않는다 (P-01)', () => {
    const result = generate(GENERAL_INPUT)

    const parsed = JSON.parse(designRulesJson(result))

    expect(parsed).not.toHaveProperty('$schema')
  })

  it('rules는 DS001~DS007의 CHK-03 기본 등급을 규칙 번호 순서로 담는다', () => {
    const result = generate(GENERAL_INPUT)

    const parsed = JSON.parse(designRulesJson(result))

    expect(parsed.rules).toEqual(SPEC_RULES)
    expect(Object.keys(parsed.rules)).toEqual(Object.keys(SPEC_RULES))
  })

  it.each([
    ['finance', FINANCE_KR_INPUT, [...CORE_TOKEN_NAMES, ...FINANCE_TOKEN_NAMES]],
    ['general', GENERAL_INPUT, [...CORE_TOKEN_NAMES]],
  ])('%s면 tokens에 생성된 색 토큰 이름 전부를 토큰 표 순서로 담는다', (_label, input, expected) => {
    const result = generate(input)

    const parsed = JSON.parse(designRulesJson(result))

    expect(parsed.tokens).toEqual(expected)
  })
})
