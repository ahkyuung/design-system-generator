import { describe, expect, it } from 'vitest'
import { ZodError } from 'zod'

import { designSystemInputSchema, normalizeInput, RADIUS_VALUES } from './input'

const VALID_INPUT = { brandColor: '#2563eb', name: 'acme-bank' } as const

const BRAND_COLOR_ERROR = 'brandColor는 #RRGGBB 또는 #RGB 형식이어야 합니다'
const NAME_ERROR = 'name은 소문자로 시작하는 2~32자의 소문자·숫자·하이픈이어야 합니다'

const getIssueMessages = (value: unknown) => {
  const result = designSystemInputSchema.safeParse(value)
  return result.success ? [] : result.error.issues.map(issue => issue.message)
}

describe('normalizeInput 브랜드 색 (INPUT-01)', () => {
  it.each([
    ['#abc', '#aabbcc'],
    ['#ABC', '#aabbcc'],
    ['#2563EB', '#2563eb'],
    ['#2563eb', '#2563eb'],
    ['#AbCdEf', '#abcdef'],
    ['#000', '#000000'],
  ])('%s를 넣으면 %s로 정규화한다', (brandColor, expected) => {
    const input = { ...VALID_INPUT, brandColor }

    const normalized = normalizeInput(input)

    expect(normalized.brandColor).toBe(expected)
  })

  it.each([
    '#abcd',
    '#aabbccdd',
    '#12345',
    '#1234567',
    '#ggg',
    '2563eb',
    'rgb(37, 99, 235)',
    'oklch(0.546 0.215 262.9)',
    'red',
    ' #2563eb',
    '#2563eb ',
    '# 2563eb',
    '',
  ])('%j이면 INPUT-01 오류 문구로 거부한다', brandColor => {
    const input = { ...VALID_INPUT, brandColor }

    const messages = getIssueMessages(input)

    expect(messages).toEqual([BRAND_COLOR_ERROR])
    expect(() => normalizeInput(input)).toThrow(ZodError)
  })

  it('brandColor가 없거나 문자열이 아니면 INPUT-01 오류 문구로 거부한다', () => {
    const inputs = [{ name: 'acme-bank' }, { ...VALID_INPUT, brandColor: 0x2563eb }]

    const messages = inputs.map(getIssueMessages)

    expect(messages).toEqual([[BRAND_COLOR_ERROR], [BRAND_COLOR_ERROR]])
  })
})

describe('normalizeInput 이름 (INPUT-02)', () => {
  it.each([
    ['ab', true],
    ['a'.repeat(32), true],
    ['a'.repeat(33), false],
    ['a', false],
    ['a1', true],
    ['acme-bank-2', true],
    ['my-design-system', true],
    ['ab-', false],
    ['a--b', false],
    ['-ab', false],
    ['1ab', false],
    ['Ab', false],
    ['aB', false],
    ['a_b', false],
    ['My DS', false],
    ['a b', false],
    [' ab', false],
    ['', false],
  ])('이름이 %j이면 통과 여부는 %s다', (name, isValid) => {
    const input = { ...VALID_INPUT, name }

    const messages = getIssueMessages(input)

    expect(messages).toEqual(isValid ? [] : [NAME_ERROR])
  })

  it('규칙에 맞지 않는 이름이면 normalizeInput이 ZodError를 던진다', () => {
    const input = { ...VALID_INPUT, name: 'My DS' }

    const act = () => normalizeInput(input)

    expect(act).toThrow(ZodError)
  })
})

describe('normalizeInput 도메인과 가격 표기 관례 (INPUT-03)', () => {
  it('domain이 없으면 general로 채우고 priceConvention은 넣지 않는다', () => {
    const normalized = normalizeInput(VALID_INPUT)

    expect(normalized.domain).toBe('general')
    expect('priceConvention' in normalized).toBe(false)
  })

  it('general 도메인에 priceConvention이 들어오면 오류 없이 결과에서 뺀다', () => {
    const input = { ...VALID_INPUT, domain: 'general', priceConvention: 'global' }

    const normalized = normalizeInput(input)

    expect('priceConvention' in normalized).toBe(false)
    expect(normalized).toEqual({ brandColor: '#2563eb', name: 'acme-bank', domain: 'general', radius: 'md' })
  })

  it('finance 도메인에 priceConvention이 없으면 kr로 채운다', () => {
    const input = { ...VALID_INPUT, domain: 'finance' }

    const normalized = normalizeInput(input)

    expect(normalized.priceConvention).toBe('kr')
  })

  it.each(['kr', 'global'] as const)('finance 도메인에 priceConvention %s가 들어오면 그대로 둔다', priceConvention => {
    const input = { ...VALID_INPUT, domain: 'finance', priceConvention }

    const normalized = normalizeInput(input)

    expect(normalized.priceConvention).toBe(priceConvention)
  })

  it.each([
    ['domain', 'game'],
    ['domain', 'FINANCE'],
    ['priceConvention', 'us'],
    ['priceConvention', null],
  ])('%s가 %j이면 ZodError를 던진다', (key, value) => {
    const input = { ...VALID_INPUT, domain: 'finance', [key]: value }

    const act = () => normalizeInput(input)

    expect(act).toThrow(ZodError)
  })
})

describe('normalizeInput 모서리 둥글기 (INPUT-04)', () => {
  it('radius가 없으면 md로 채운다', () => {
    const normalized = normalizeInput(VALID_INPUT)

    expect(normalized.radius).toBe('md')
  })

  it.each(['none', 'sm', 'md', 'lg'] as const)('radius %s는 그대로 둔다', radius => {
    const input = { ...VALID_INPUT, radius }

    const normalized = normalizeInput(input)

    expect(normalized.radius).toBe(radius)
  })

  it.each(['xl', 'MD', '0.5rem', 8])('radius가 %j이면 ZodError를 던진다', radius => {
    const input = { ...VALID_INPUT, radius }

    const act = () => normalizeInput(input)

    expect(act).toThrow(ZodError)
  })

  it('radius 값마다 --radius 값이 INPUT-04 표와 같다', () => {
    const expected = { none: '0rem', sm: '0.25rem', md: '0.5rem', lg: '0.75rem' }

    expect(RADIUS_VALUES).toEqual(expected)
  })
})

describe('normalizeInput 입력 전체 (INPUT)', () => {
  it.each([
    [{ ...VALID_INPUT, brandColr: '#2563eb' }],
    [{ ...VALID_INPUT, extra: true }],
    [{ ...VALID_INPUT, domain: 'finance', theme: 'dark' }],
  ])('모르는 키가 있으면 ZodError를 던진다 (%j)', input => {
    const result = designSystemInputSchema.safeParse(input)

    expect(result.success).toBe(false)
    expect(result.error?.issues.map(issue => issue.code)).toEqual(['unrecognized_keys'])
    expect(() => normalizeInput(input)).toThrow(ZodError)
  })

  it.each([null, undefined, 'acme-bank', 42, []])('입력이 객체가 아닌 %j이면 ZodError를 던진다', input => {
    const act = () => normalizeInput(input)

    expect(act).toThrow(ZodError)
  })

  it.each([
    [VALID_INPUT],
    [{ brandColor: '#ABC', name: 'ab' }],
    [{ brandColor: '#2563EB', name: 'acme-bank', domain: 'general', priceConvention: 'global', radius: 'lg' }],
    [{ brandColor: '#facc15', name: 'acme-bank', domain: 'finance' }],
    [{ brandColor: '#FACC15', name: 'acme-bank', domain: 'finance', priceConvention: 'global', radius: 'none' }],
  ])('두 번 정규화해도 한 번 정규화한 결과와 같다 (%j)', input => {
    const once = normalizeInput(input)

    const twice = normalizeInput(once)

    expect(twice).toEqual(once)
    expect(Object.keys(twice)).toEqual(Object.keys(once))
  })

  it('정규화 결과는 정해진 키 순서로 만든다', () => {
    const input = { radius: 'sm', priceConvention: 'global', domain: 'finance', name: 'acme-bank', brandColor: '#2563EB' }

    const normalized = normalizeInput(input)

    expect(Object.keys(normalized)).toEqual(['brandColor', 'name', 'domain', 'priceConvention', 'radius'])
  })

  it('얼린 입력 객체를 넣어도 입력을 바꾸지 않고 새 객체를 돌려준다', () => {
    const input = Object.freeze({ brandColor: '#ABC', name: 'acme-bank', domain: 'general', priceConvention: 'kr' })

    const normalized = normalizeInput(input)

    expect(input).toEqual({ brandColor: '#ABC', name: 'acme-bank', domain: 'general', priceConvention: 'kr' })
    expect(normalized).not.toBe(input)
  })

  it('같은 입력을 두 번 정규화하면 깊이 같은 결과가 나온다 (P-01)', () => {
    const input = { brandColor: '#2563EB', name: 'acme-bank', domain: 'finance' }

    const first = normalizeInput(input)
    const second = normalizeInput(input)

    expect(second).toEqual(first)
  })
})
