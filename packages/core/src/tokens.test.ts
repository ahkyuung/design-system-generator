import { describe, expect, expectTypeOf, it } from 'vitest'

import type { IOklch } from './color/color.interface'
import { getContrastRatio } from './color/contrast'
import { quantizeOklchInSrgbGamut } from './color/gamut'
import { formatOklch, hexToOklch } from './color/oklch'
import type { INormalizedInput } from './input'
import { normalizeInput } from './input'
import type { TPalette } from './palette'
import { createPalette, createPalettes } from './palette'
import type { ITokenSet } from './tokens'
import { createTokens } from './tokens'
import type { TCoreTokenName, TFinanceTokenName, TMode, TStatus, TTokenName } from './tokens.constant'
import { CORE_TOKEN_SOURCES, FINANCE_TOKEN_NAMES, PRICE_TOKEN_SOURCES, STATUS_TOKEN_SOURCES } from './tokens.constant'
import type { IModeColorSources } from './tokens.interface'

// 스펙 표를 상수에서 가져오지 않고 스펙 표기 그대로 옮겨 적음. 상수가 스펙과 어긋나면 여기서 잡힘
// 표기: B = brand, N = neutral, R = red, A = amber, G = green, U = blue. 'input' = 입력 색을 결과물 값(PAL-01 격자, sRGB 범위 안)으로 맞춘 것, 'white|N-950' = 둘 중 primary와 대비가 높은 쪽
type TSpecSource = string
type TSpecRow = readonly [light: TSpecSource, dark: TSpecSource]

const SPEC_CORE_TOKENS = {
  background: ['white', 'N-950'],
  foreground: ['N-950', 'N-50'],
  card: ['white', 'N-900'],
  'card-foreground': ['N-950', 'N-50'],
  popover: ['white', 'N-900'],
  'popover-foreground': ['N-950', 'N-50'],
  primary: ['input', 'input'],
  'primary-foreground': ['white|N-950', 'white|N-950'],
  secondary: ['N-100', 'N-800'],
  'secondary-foreground': ['N-900', 'N-50'],
  muted: ['N-100', 'N-800'],
  'muted-foreground': ['N-600', 'N-400'],
  accent: ['B-50', 'B-900'],
  'accent-foreground': ['B-900', 'B-50'],
  destructive: ['R-600', 'R-500'],
  'destructive-foreground': ['white', 'N-950'],
  border: ['N-200', 'N-800'],
  input: ['N-200', 'N-800'],
  ring: ['B-500', 'B-400'],
} as const satisfies Record<string, TSpecRow>

const SPEC_PRICE_TOKENS = {
  kr: {
    'price-up': ['R-600', 'R-400'],
    'price-down': ['U-600', 'U-400'],
    'price-flat': ['N-600', 'N-400'],
  },
  global: {
    'price-up': ['G-600', 'G-400'],
    'price-down': ['R-600', 'R-400'],
    'price-flat': ['N-600', 'N-400'],
  },
} as const satisfies Record<string, Record<string, TSpecRow>>

const SPEC_STATUS_TOKENS = {
  'status-success': ['G-100', 'G-900'],
  'status-success-foreground': ['G-800', 'G-100'],
  'status-warning': ['A-100', 'A-900'],
  'status-warning-foreground': ['A-800', 'A-100'],
  'status-danger': ['R-100', 'R-900'],
  'status-danger-foreground': ['R-800', 'R-100'],
  'status-info': ['U-100', 'U-900'],
  'status-info-foreground': ['U-800', 'U-100'],
  'status-neutral': ['N-100', 'N-800'],
  'status-neutral-foreground': ['N-700', 'N-200'],
} as const satisfies Record<string, TSpecRow>

const SPEC_RADIUS = { none: '0rem', sm: '0.25rem', md: '0.5rem', lg: '0.75rem' } as const

const WHITE = { l: 1, c: 0, h: 0 }
const SPEC_DOMAIN_PALETTES = {
  R: createPalette(25, 0.2),
  A: createPalette(75, 0.2),
  G: createPalette(150, 0.2),
  U: createPalette(255, 0.2),
}

const SPEC_CORE_NAMES = Object.keys(SPEC_CORE_TOKENS)
const SPEC_FINANCE_NAMES = [...Object.keys(SPEC_PRICE_TOKENS.kr), ...Object.keys(SPEC_STATUS_TOKENS)]
const MODE_INDEX = { light: 0, dark: 1 } as const satisfies Record<TMode, number>

const GENERAL_INPUT = normalizeInput({ brandColor: '#2563eb', name: 'acme-bank' })
const FINANCE_KR_INPUT = normalizeInput({ brandColor: '#2563eb', name: 'acme-bank', domain: 'finance', priceConvention: 'kr' })
const FINANCE_GLOBAL_INPUT = normalizeInput({ brandColor: '#facc15', name: 'acme-bank', domain: 'finance', priceConvention: 'global' })

const SAMPLE_INPUTS = [
  GENERAL_INPUT,
  FINANCE_KR_INPUT,
  FINANCE_GLOBAL_INPUT,
  normalizeInput({ brandColor: '#1e3a8a', name: 'acme-bank', domain: 'finance', radius: 'lg' }),
  normalizeInput({ brandColor: '#808080', name: 'acme-bank' }),
  normalizeInput({ brandColor: '#00ff00', name: 'acme-bank', domain: 'finance', priceConvention: 'global' }),
]

const createTokensFor = (input: INormalizedInput) => createTokens(createPalettes(input), input)

const toInputTokenColor = (hex: string) => quantizeOklchInSrgbGamut(hexToOklch(hex))

const resolveSpecSource = (source: TSpecSource, input: INormalizedInput): IOklch => {
  const palettes = createPalettes(input)
  const neutral950 = palettes.neutral[950]
  if (source === 'white') return WHITE
  if (source === 'input') return toInputTokenColor(input.brandColor)
  if (source === 'white|N-950') {
    const primary = toInputTokenColor(input.brandColor)
    return getContrastRatio(WHITE, primary) >= getContrastRatio(neutral950, primary) ? WHITE : neutral950
  }
  const [initial, step] = source.split('-')
  const specPalettes: Record<string, TPalette> = { B: palettes.brand, N: palettes.neutral, ...SPEC_DOMAIN_PALETTES }
  const palette = specPalettes[initial ?? '']
  // 표기의 단계 숫자는 문자열에서 온다. 표에 없는 단계면 undefined가 되어 아래에서 던진다
  const color = palette?.[Number(step) as keyof TPalette]
  if (!color) throw new Error(`스펙 표기를 읽을 수 없습니다: ${source}`)
  return color
}

const resolveSpecTable = (table: Record<string, TSpecRow>, mode: TMode, input: INormalizedInput) =>
  Object.fromEntries(Object.entries(table).map(([name, row]) => [name, resolveSpecSource(row[MODE_INDEX[mode]], input)]))

const pickTokens = (tokens: ITokenSet['light'], names: readonly string[]) =>
  Object.fromEntries(Object.entries(tokens).filter(([name]) => names.includes(name)))

const deepFreeze = <T>(value: T): T => {
  if (typeof value === 'object' && value !== null) {
    for (const child of Object.values(value)) deepFreeze(child)
    Object.freeze(value)
  }
  return value
}

const MODES_CASES = [['light'], ['dark']] as const

describe('토큰 이름 타입 (SEM-01, SEM-02)', () => {
  it('TCoreTokenName은 SEM-01 표의 토큰 이름 전부다', () => {
    expectTypeOf<TCoreTokenName>().toEqualTypeOf<keyof typeof SPEC_CORE_TOKENS>()
  })

  it('TFinanceTokenName은 SEM-02 표의 가격·상태 토큰 이름 전부이고 스펙의 템플릿 타입과 같다', () => {
    expectTypeOf<TFinanceTokenName>().toEqualTypeOf<keyof typeof SPEC_PRICE_TOKENS.kr | keyof typeof SPEC_STATUS_TOKENS>()
    expectTypeOf<TFinanceTokenName>().toEqualTypeOf<'price-up' | 'price-down' | 'price-flat' | `status-${TStatus}` | `status-${TStatus}-foreground`>()
    expectTypeOf<TTokenName>().toEqualTypeOf<TCoreTokenName | TFinanceTokenName>()
  })

  it('light·dark 매핑은 토큰 전부를 덮는 satisfies 타입이고, 모드가 빠지면 타입 오류다', () => {
    expectTypeOf(CORE_TOKEN_SOURCES).toExtend<Record<TCoreTokenName, IModeColorSources>>()
    expectTypeOf(STATUS_TOKEN_SOURCES).toExtend<Record<Extract<TFinanceTokenName, `status-${string}`>, IModeColorSources>>()
    expectTypeOf(PRICE_TOKEN_SOURCES.kr).toExtend<Record<Extract<TFinanceTokenName, `price-${string}`>, IModeColorSources>>()
    expectTypeOf(PRICE_TOKEN_SOURCES.global).toExtend<Record<Extract<TFinanceTokenName, `price-${string}`>, IModeColorSources>>()

    // @ts-expect-error SEM-01: dark가 빠진 매핑은 타입 오류여야 한다
    const missingDark: IModeColorSources = { light: 'white' }

    expect(missingDark).toBeDefined()
  })

  it('모드 토큰 객체에서 SEM-01 토큰이 하나라도 빠지면 타입 오류다', () => {
    const { ring, ...withoutRing } = createTokensFor(GENERAL_INPUT).light

    // @ts-expect-error SEM-01: ring이 빠진 모드 토큰은 타입 오류여야 한다
    const light: ITokenSet['light'] = withoutRing

    expect(ring).toBeDefined()
    expect(light).not.toHaveProperty('ring')
  })
})

describe('createTokens 기본 의미 토큰 (SEM-01)', () => {
  it.each(
    SAMPLE_INPUTS.flatMap(input => MODES_CASES.map(([mode]) => [input.brandColor, input.domain, mode, input] as const))
  )('%s %s 입력의 %s 모드 SEM-01 토큰이 표의 색과 같다', (_brandColor, _domain, mode, input) => {
    const tokens = createTokensFor(input)

    expect(pickTokens(tokens[mode], SPEC_CORE_NAMES)).toEqual(resolveSpecTable(SPEC_CORE_TOKENS, mode, input))
  })

  it.each(MODES_CASES)('general이면 %s 모드 토큰 키가 SEM-01 표의 토큰 전부이고 표 순서다', mode => {
    const tokens = createTokensFor(GENERAL_INPUT)

    expect(Object.keys(tokens[mode])).toEqual(SPEC_CORE_NAMES)
  })

  it.each([
    '#2563eb',
    '#facc15',
    '#808080',
    '#ffffff',
    '#000000',
  ])('%s이면 primary는 light·dark 모두 입력 색을 반올림해 쓴 값 그대로다', brandColor => {
    const input = normalizeInput({ brandColor, name: 'acme-bank' })

    const tokens = createTokensFor(input)

    expect([formatOklch(tokens.light.primary), formatOklch(tokens.dark.primary)]).toEqual([
      formatOklch(hexToOklch(brandColor)),
      formatOklch(hexToOklch(brandColor)),
    ])
    expect(tokens.light.primary).toEqual(toInputTokenColor(brandColor))
  })

  it('#ff0000처럼 반올림하면 C가 올라 sRGB 범위를 넘는 입력 색은 primary의 C를 격자 한 칸 내린다 (PAL-04)', () => {
    const input = normalizeInput({ brandColor: '#ff0000', name: 'acme-bank' })

    const tokens = createTokensFor(input)

    expect(formatOklch(hexToOklch('#ff0000'))).toBe('oklch(0.628 0.258 29.2)')
    expect(formatOklch(tokens.light.primary)).toBe('oklch(0.628 0.257 29.2)')
  })

  it.each([
    ['#facc15', 'N-950'],
    ['#1e3a8a', 'white'],
    ['#2563eb', 'white'],
  ])('%s이면 primary-foreground는 light·dark 모두 %s다', (brandColor, expectedSource) => {
    const input = normalizeInput({ brandColor, name: 'acme-bank' })
    const expected = expectedSource === 'white' ? WHITE : createPalettes(input).neutral[950]

    const tokens = createTokensFor(input)

    expect([tokens.light['primary-foreground'], tokens.dark['primary-foreground']]).toEqual([expected, expected])
  })

  it('밝은 브랜드색(#facc15)과 어두운 브랜드색(#1e3a8a)이면 primary-foreground가 서로 다르다', () => {
    const bright = createTokensFor(normalizeInput({ brandColor: '#facc15', name: 'acme-bank' }))

    const dark = createTokensFor(normalizeInput({ brandColor: '#1e3a8a', name: 'acme-bank' }))

    expect(bright.light['primary-foreground']).not.toEqual(dark.light['primary-foreground'])
    expect(bright.light['primary-foreground']).toEqual(createPalettes(normalizeInput({ brandColor: '#facc15', name: 'acme-bank' })).neutral[950])
    expect(dark.light['primary-foreground']).toEqual(WHITE)
  })

  it('general이어도 destructive는 red 팔레트(H 25, 기준 채도 0.20)로 만든다', () => {
    const palettes = createPalettes(GENERAL_INPUT)

    const tokens = createTokens(palettes, GENERAL_INPUT)

    expect(palettes.red).toBeUndefined()
    expect([tokens.light.destructive, tokens.dark.destructive]).toEqual([SPEC_DOMAIN_PALETTES.R[600], SPEC_DOMAIN_PALETTES.R[500]])
  })

  it('고정 글자색 토큰은 primary-foreground와 destructive-foreground다', () => {
    const tokens = createTokensFor(FINANCE_KR_INPUT)

    expect([...tokens.fixedForeground]).toEqual(['primary-foreground', 'destructive-foreground'])
  })
})

describe('createTokens 금융 도메인 토큰 (SEM-02)', () => {
  it.each(
    [FINANCE_KR_INPUT, FINANCE_GLOBAL_INPUT, { ...FINANCE_GLOBAL_INPUT, priceConvention: 'kr' as const }].flatMap(input =>
      MODES_CASES.map(([mode]) => [input.priceConvention, input.brandColor, mode, input] as const)
    )
  )('finance %s %s 입력의 %s 모드 가격·상태 토큰이 표의 색과 같다', (priceConvention, _brandColor, mode, input) => {
    const tokens = createTokensFor(input)
    const priceTable = priceConvention === 'global' ? SPEC_PRICE_TOKENS.global : SPEC_PRICE_TOKENS.kr

    expect(pickTokens(tokens[mode], SPEC_FINANCE_NAMES)).toEqual({
      ...resolveSpecTable(priceTable, mode, input),
      ...resolveSpecTable(SPEC_STATUS_TOKENS, mode, input),
    })
  })

  it.each(MODES_CASES)('finance이면 %s 모드 토큰 키가 SEM-01 표 다음 SEM-02 표 순서로 모두 있다', mode => {
    const tokens = createTokensFor(FINANCE_KR_INPUT)

    expect(Object.keys(tokens[mode])).toEqual([...SPEC_CORE_NAMES, ...SPEC_FINANCE_NAMES])
    expect(FINANCE_TOKEN_NAMES).toEqual(SPEC_FINANCE_NAMES)
  })

  it('kr과 global을 바꾸면 price-up·price-down 색이 바뀌고 price-flat·status 토큰은 그대로다', () => {
    const kr = createTokensFor(FINANCE_KR_INPUT)
    const globalInput = { ...FINANCE_KR_INPUT, priceConvention: 'global' as const }

    const global = createTokensFor(globalInput)

    for (const mode of ['light', 'dark'] as const) {
      expect(global[mode]['price-up']).not.toEqual(kr[mode]['price-up'])
      expect(global[mode]['price-down']).not.toEqual(kr[mode]['price-down'])
      expect(global[mode]['price-flat']).toEqual(kr[mode]['price-flat'])
      expect(pickTokens(global[mode], Object.keys(SPEC_STATUS_TOKENS))).toEqual(pickTokens(kr[mode], Object.keys(SPEC_STATUS_TOKENS)))
    }
    expect([kr.light['price-up'], kr.light['price-down']]).toEqual([SPEC_DOMAIN_PALETTES.R[600], SPEC_DOMAIN_PALETTES.U[600]])
    expect([global.light['price-up'], global.light['price-down']]).toEqual([SPEC_DOMAIN_PALETTES.G[600], SPEC_DOMAIN_PALETTES.R[600]])
  })

  it.each(MODES_CASES)('general이면 %s 모드에 금융 토큰 키가 하나도 없다', mode => {
    const tokens = createTokensFor(GENERAL_INPUT)

    const financeKeys = SPEC_FINANCE_NAMES.filter(name => name in tokens[mode])

    expect(financeKeys).toEqual([])
  })

  it('general 입력에 finance 팔레트를 넘겨도 금융 토큰을 만들지 않는다', () => {
    const palettes = createPalettes(FINANCE_KR_INPUT)

    const tokens = createTokens(palettes, GENERAL_INPUT)

    expect(Object.keys(tokens.light)).toEqual(SPEC_CORE_NAMES)
    expect(Object.keys(tokens.dark)).toEqual(SPEC_CORE_NAMES)
  })
})

describe('createTokens 둥글기 (SEM-03)', () => {
  it.each(Object.entries(SPEC_RADIUS))('radius %s이면 radius 값은 %s다', (radius, expected) => {
    const input = normalizeInput({ brandColor: '#2563eb', name: 'acme-bank', radius })

    const tokens = createTokensFor(input)

    expect(tokens.radius).toBe(expected)
  })
})

describe('createTokens 결정성과 순수성 (P-01, CORE-01)', () => {
  it.each(
    SAMPLE_INPUTS.map(input => [input.brandColor, input.domain, input] as const)
  )('%s %s 입력으로 두 번 만들면 깊이 같은 결과가 나온다', (_brandColor, _domain, input) => {
    const first = createTokensFor(input)

    const second = createTokensFor(input)

    expect(second).toEqual(first)
    expect(Object.keys(second.light)).toEqual(Object.keys(first.light))
  })

  it('얼린 팔레트와 입력을 넣어도 인자를 바꾸지 않는다', () => {
    const input = deepFreeze({ ...FINANCE_KR_INPUT })
    const palettes = deepFreeze(createPalettes(FINANCE_KR_INPUT))

    const tokens = createTokens(palettes, input)

    expect(input).toEqual(FINANCE_KR_INPUT)
    expect(palettes).toEqual(createPalettes(FINANCE_KR_INPUT))
    expect(tokens.light.primary).toEqual(toInputTokenColor('#2563eb'))
  })

  it('결과 색은 팔레트 색과 같은 객체를 공유하지 않는다', () => {
    const palettes = createPalettes(GENERAL_INPUT)

    const tokens = createTokens(palettes, GENERAL_INPUT)

    expect(tokens.light.foreground).toEqual(palettes.neutral[950])
    expect(tokens.light.foreground).not.toBe(palettes.neutral[950])
    expect(tokens.light.border).not.toBe(tokens.light.input)
  })
})
