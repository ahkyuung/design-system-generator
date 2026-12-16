import { describe, expect, it } from 'vitest'

import { parseOklch, readThemeCssColors } from './__fixtures__/outputColors'
import type { IOklch } from './color/color.interface'
import { getContrastRatio } from './color/contrast'
import { isInSrgbGamut, quantizeOklchInSrgbGamut } from './color/gamut'
import { formatOklch, hexToOklch } from './color/oklch'
import { checkAndAdjust, roundRatio } from './contrast-checks'
import { ADJUST_L_STEP, CONTRAST_PAIRS, MAX_L_SHIFT } from './contrast-checks.constant'
import type { IContrastCheckResult, IContrastPair } from './contrast-checks.interface'
import { generate } from './generate'
import type { INormalizedInput } from './input'
import { normalizeInput } from './input'
import { THEME_CSS_PATH } from './outputs/outputs.constant'
import { createPalettes } from './palette'
import type { ITokenSet, TModeTokens } from './tokens'
import { createTokens } from './tokens'
import type { TMode, TTokenName } from './tokens.constant'
import { CORE_TOKEN_NAMES, FINANCE_TOKEN_NAMES, MODES } from './tokens.constant'

// CON-02 표를 상수에서 가져오지 않고 스펙 표기 그대로 옮겨 적음. 상수가 스펙과 어긋나면 여기서 잡힘
const SPEC_PAIRS = [
  ['foreground', 'background', 4.5, 'error'],
  ['card-foreground', 'card', 4.5, 'error'],
  ['popover-foreground', 'popover', 4.5, 'error'],
  ['primary-foreground', 'primary', 4.5, 'error'],
  ['secondary-foreground', 'secondary', 4.5, 'error'],
  ['muted-foreground', 'background', 4.5, 'error'],
  ['muted-foreground', 'muted', 4.5, 'error'],
  ['accent-foreground', 'accent', 4.5, 'error'],
  ['destructive', 'background', 4.5, 'error'],
  ['destructive-foreground', 'destructive', 4.5, 'error'],
  ['ring', 'background', 3, 'error'],
  ['border', 'background', 3, 'warn'],
  ['input', 'background', 3, 'warn'],
  ['price-up', 'background', 4.5, 'error'],
  ['price-down', 'background', 4.5, 'error'],
  ['price-flat', 'background', 4.5, 'error'],
  ['price-up', 'card', 4.5, 'error'],
  ['price-down', 'card', 4.5, 'error'],
  ['price-flat', 'card', 4.5, 'error'],
  ['status-success-foreground', 'status-success', 4.5, 'error'],
  ['status-warning-foreground', 'status-warning', 4.5, 'error'],
  ['status-danger-foreground', 'status-danger', 4.5, 'error'],
  ['status-info-foreground', 'status-info', 4.5, 'error'],
  ['status-neutral-foreground', 'status-neutral', 4.5, 'error'],
] as const
/** CON-02 표에서 finance 조건이 붙은 행 수 (가격 6 + 상태 5) */
const SPEC_FINANCE_PAIR_COUNT = 11

const GENERAL_INPUT = normalizeInput({ brandColor: '#2563eb', name: 'acme-bank' })
const FINANCE_KR_INPUT = normalizeInput({ brandColor: '#2563eb', name: 'acme-bank', domain: 'finance', priceConvention: 'kr' })
const FINANCE_GLOBAL_INPUT = normalizeInput({ brandColor: '#facc15', name: 'acme-bank', domain: 'finance', priceConvention: 'global' })

const SWEEP_BRAND_COLORS = [
  '#ff0000',
  '#00ff00',
  '#0000ff',
  '#ffff00',
  '#00ffff',
  '#ff00ff',
  '#2563eb',
  '#facc15',
  '#16a34a',
  '#ea580c',
  '#7c3aed',
  '#db2777',
  '#0d9488',
  '#fbcfe8',
  '#bae6fd',
  '#d9f99d',
  '#fde68a',
  '#e9d5ff',
  '#0a0a0a',
  '#1e1b4b',
  '#052e16',
  '#3f0d12',
  '#000000',
  '#ffffff',
  '#808080',
  '#767676',
  '#f5f5f5',
  '#333333',
  '#ff7f50',
  '#40e0d0',
] as const

const createTokensFor = (input: INormalizedInput) => createTokens(createPalettes(input), input)

/** 결과물 테마 CSS에 쓰인 문자열을 다시 읽은 색. 대비·범위 판정은 내부 값이 아니라 이 값으로 확인함 */
const toWrittenColor = (color: IOklch) => parseOklch(formatOklch(color))

/** 채널마다 0, 17, …, 255 (16단계) */
const GRID_BRAND_COLORS = Array.from({ length: 16 ** 3 }, (_, index) => {
  const channels = [Math.floor(index / 256), Math.floor(index / 16) % 16, index % 16].map(value => (value * 17).toString(16).padStart(2, '0'))
  return `#${channels.join('')}`
})

const readWrittenTokens = (input: unknown) => {
  const result = generate(input)
  const css = result.files.find(file => file.path === THEME_CSS_PATH)?.content
  if (css === undefined) throw new Error('theme.css가 없습니다')
  return { report: result.report, written: readThemeCssColors(css) }
}

const findWrittenValueProblems = (input: { brandColor: string; domain: string; priceConvention?: string }) => {
  const { report, written } = readWrittenTokens({ ...input, name: 'acme-bank' })
  const label = `${input.brandColor} ${input.domain} ${input.priceConvention ?? ''}`
  const contrastProblems = report.checks.flatMap(check => {
    const foreground = written[check.mode][check.foreground]
    const background = written[check.mode][check.background]
    if (!foreground || !background) return [`${label} ${check.foreground}/${check.background} ${check.mode} 값 없음`]
    const ratio = getContrastRatio(foreground, background)
    const isPassing = check.status === 'pass' || check.status === 'adjusted'
    const where = `${label} ${check.foreground}/${check.background} ${check.mode} ${check.status} ${ratio}`
    if (isPassing !== ratio >= check.required) return [where]
    if (check.ratio > ratio || ratio - check.ratio >= 0.01) return [`${where} 표시 ${check.ratio}`]
    return []
  })
  const gamutProblems = MODES.flatMap(mode =>
    Object.entries(written[mode])
      .filter(([, color]) => !isInSrgbGamut(color))
      .map(([name, color]) => `${label} ${mode} ${name} ${formatOklch(color)}`)
  )
  return { contrastProblems, gamutProblems }
}

const createInput = (brandColor: string, domain: 'general' | 'finance', priceConvention?: 'kr' | 'global') =>
  normalizeInput({ brandColor, name: 'acme-bank', domain, ...(priceConvention ? { priceConvention } : {}) })

const SWEEP_INPUTS = SWEEP_BRAND_COLORS.flatMap(brandColor => [
  createInput(brandColor, 'general'),
  createInput(brandColor, 'finance', 'kr'),
  createInput(brandColor, 'finance', 'global'),
])

const getColor = (tokens: ITokenSet, mode: TMode, name: TTokenName) => {
  const modeTokens: TModeTokens = tokens[mode]
  return modeTokens[name]
}

const withColor = (tokens: ITokenSet, mode: TMode, name: TTokenName, color: IOklch): ITokenSet => ({
  ...tokens,
  [mode]: { ...tokens[mode], [name]: color },
})

const findCheck = (checks: readonly IContrastCheckResult[], foreground: TTokenName, background: TTokenName, mode: TMode) => {
  const check = checks.find(item => item.foreground === foreground && item.background === background && item.mode === mode)
  if (!check) throw new Error(`검사가 없습니다: ${foreground}/${background} ${mode}`)
  return check
}

const deepFreeze = <T>(value: T): T => {
  if (typeof value === 'object' && value !== null) {
    for (const child of Object.values(value)) deepFreeze(child)
    Object.freeze(value)
  }
  return value
}

const toPlain = (tokens: ITokenSet) => ({
  light: JSON.parse(JSON.stringify(tokens.light)),
  dark: JSON.parse(JSON.stringify(tokens.dark)),
  radius: tokens.radius,
  fixedForeground: [...tokens.fixedForeground],
})

const listColors = (tokens: ITokenSet) =>
  MODES.flatMap(mode =>
    [...CORE_TOKEN_NAMES, ...FINANCE_TOKEN_NAMES].flatMap(name => {
      const color = getColor(tokens, mode, name)
      return color ? [{ mode, name, color }] : []
    })
  )

describe('CONTRAST_PAIRS (CON-02)', () => {
  it('CON-02 표의 글자·배경·기준·등급을 표 순서 그대로 담는다', () => {
    const pairs = CONTRAST_PAIRS.map(pair => [pair.foreground, pair.background, pair.required, pair.level])

    expect(pairs).toEqual(SPEC_PAIRS)
  })
})

describe('roundRatio (CON-05)', () => {
  it.each([
    [21, 21],
    [4.54222, 4.54],
    [4.5049, 4.5],
    [4.5, 4.5],
    [4.497, 4.49],
    [4.4999999, 4.49],
    [3.998476, 3.99],
    [2.9999, 2.99],
    [1, 1],
  ])('%d이면 소수 셋째 자리부터 버려 %d다', (ratio, expected) => {
    const rounded = roundRatio(ratio)

    expect(rounded).toBe(expected)
  })
})

describe('checkAndAdjust 리포트 형식 (CON-02, CON-05)', () => {
  it('general이면 금융 쌍을 빼고 표 순서 → light, dark 순서로 검사한다', () => {
    const tokens = createTokensFor(GENERAL_INPUT)

    const { report } = checkAndAdjust(tokens)

    const expected = SPEC_PAIRS.slice(0, SPEC_PAIRS.length - SPEC_FINANCE_PAIR_COUNT).flatMap(([foreground, background, required]) =>
      MODES.map(mode => ({ foreground, background, mode, required }))
    )
    expect(report.checks.map(({ foreground, background, mode, required }) => ({ foreground, background, mode, required }))).toEqual(expected)
  })

  it('finance면 금융 쌍까지 표 순서 → light, dark 순서로 48개를 검사한다', () => {
    const tokens = createTokensFor(FINANCE_KR_INPUT)

    const { report } = checkAndAdjust(tokens)

    const expected = SPEC_PAIRS.flatMap(([foreground, background]) => MODES.map(mode => `${foreground}/${background}/${mode}`))
    expect(report.checks.map(check => `${check.foreground}/${check.background}/${check.mode}`)).toEqual(expected)
    expect(report.checks).toHaveLength(48)
  })

  it('ratio는 최종 토큰의 대비비에서 소수 셋째 자리부터 버린 값이다', () => {
    const tokens = createTokensFor(FINANCE_GLOBAL_INPUT)

    const result = checkAndAdjust(tokens)

    for (const check of result.report.checks) {
      const foreground = getColor(result.tokens, check.mode, check.foreground)
      const background = getColor(result.tokens, check.mode, check.background)
      if (!foreground || !background) throw new Error('토큰이 없습니다')
      const ratio = getContrastRatio(foreground, background)
      expect(check.ratio).toBeLessThanOrEqual(ratio)
      expect(ratio - check.ratio).toBeLessThan(0.01)
    }
  })

  it('pass이면 보정 관련 필드가 없다', () => {
    const tokens = createTokensFor(GENERAL_INPUT)

    const { report } = checkAndAdjust(tokens)

    const check = findCheck(report.checks, 'foreground', 'background', 'light')
    expect(check).toEqual({
      foreground: 'foreground',
      background: 'background',
      mode: 'light',
      required: 4.5,
      ratio: check.ratio,
      status: 'pass',
      adjusted: false,
    })
  })
})

describe('checkAndAdjust 보정 (CON-03)', () => {
  it('#facc15를 넣으면 primary-foreground/primary가 두 모드 모두 통과한다', () => {
    const tokens = createTokensFor(FINANCE_GLOBAL_INPUT)

    const { report } = checkAndAdjust(tokens)

    for (const mode of MODES) {
      const check = findCheck(report.checks, 'primary-foreground', 'primary', mode)
      expect(['pass', 'adjusted']).toContain(check.status)
      expect(check.ratio).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('고정 글자색이 미달이면 배경 primary를 옮기고 adjusted, from, to, adjustedToken을 채운다', () => {
    // #ff0000은 white(3.99)와 N-950(4.3x) 모두 4.5 미만이라 N-950이 고정 글자색으로 정해지고 primary를 밝게 옮겨야 한다
    const input = createInput('#ff0000', 'general')
    const tokens = createTokensFor(input)

    const { report, tokens: adjusted } = checkAndAdjust(tokens)

    const check = findCheck(report.checks, 'primary-foreground', 'primary', 'light')
    expect(check.status).toBe('adjusted')
    expect(check.adjusted).toBe(true)
    expect(check.adjustedToken).toBe('primary')
    expect(check.from).toBe(formatOklch(quantizeOklchInSrgbGamut(hexToOklch('#ff0000'))))
    expect(check.to).toBe(formatOklch(adjusted.light.primary))
    expect(check.initialRatio).toBeLessThan(4.5)
    expect(check.ratio).toBeGreaterThanOrEqual(4.5)
    expect(adjusted.light['primary-foreground']).toEqual(tokens.light['primary-foreground'])
  })

  it('상대 색이 어두우면 밝게, 0.01 단계로 옮기고 처음 통과한 단계에서 멈춘다', () => {
    const input = createInput('#ff0000', 'general')
    const tokens = createTokensFor(input)
    const original = tokens.light.primary
    const counterpart = tokens.light['primary-foreground']

    const { tokens: adjusted } = checkAndAdjust(tokens)

    const moved = adjusted.light.primary
    const steps = (moved.l - original.l) / ADJUST_L_STEP
    expect(counterpart.l).toBeLessThan(0.5)
    expect(steps).toBeGreaterThan(0)
    expect(steps).toBeCloseTo(Math.round(steps), 9)
    expect(moved.h).toBe(original.h)
    expect(moved).toEqual(quantizeOklchInSrgbGamut({ l: moved.l, c: original.c, h: original.h }))
    const previous = quantizeOklchInSrgbGamut({ l: moved.l - ADJUST_L_STEP, c: original.c, h: original.h })
    expect(getContrastRatio(counterpart, previous)).toBeLessThan(4.5)
    expect(getContrastRatio(counterpart, moved)).toBeGreaterThanOrEqual(4.5)
  })

  it('고정 글자색이 아니면 글자 쪽을 옮기고, 상대 색이 밝으면 어둡게 옮긴다', () => {
    const base = createTokensFor(GENERAL_INPUT)
    const tokens = withColor(base, 'light', 'foreground', { l: 0.8, c: 0, h: 0 })
    const pairs: IContrastPair[] = [{ foreground: 'foreground', background: 'background', required: 4.5, level: 'error' }]

    const { report, tokens: adjusted } = checkAndAdjust(tokens, pairs)

    const check = findCheck(report.checks, 'foreground', 'background', 'light')
    expect(check.status).toBe('adjusted')
    expect(check.adjustedToken).toBe('foreground')
    expect(adjusted.light.foreground.l).toBeLessThan(0.8)
    expect(adjusted.light.background).toEqual(base.light.background)
  })

  it('fixedForeground에 없으면 primary-foreground도 글자 쪽으로 옮긴다', () => {
    const base = createTokensFor(createInput('#ff0000', 'general'))
    const tokens: ITokenSet = { ...base, fixedForeground: new Set<TTokenName>() }

    const { report, tokens: adjusted } = checkAndAdjust(tokens)

    const check = findCheck(report.checks, 'primary-foreground', 'primary', 'light')
    expect(check.adjustedToken).toBe('primary-foreground')
    expect(adjusted.light.primary).toEqual(base.light.primary)
  })

  it('보정할 수 없는 쌍을 주입하면 fail과 passed: false를 남기고 그 쌍의 토큰은 옮기지 않는다', () => {
    // background(white / N-950)를 card(white / N-900)에서 L 0.40 안에서 4.5까지 떼어 놓을 수 없다
    const tokens = createTokensFor(GENERAL_INPUT)
    const pairs: IContrastPair[] = [{ foreground: 'background', background: 'card', required: 4.5, level: 'error' }]

    const result = checkAndAdjust(tokens, pairs)

    expect(result.report.passed).toBe(false)
    expect(result.report.checks.map(check => check.status)).toEqual(['fail', 'fail'])
    expect(result.report.checks.every(check => check.adjusted === false && check.initialRatio !== undefined)).toBe(true)
    expect(toPlain(result.tokens)).toEqual(toPlain(tokens))
  })

  it('L이 1에 닿으면 멈추고 fail로 남긴다', () => {
    // white 배경을 N-950에서 떼려면 더 밝게 해야 하는데 이미 L = 1이다
    const tokens = createTokensFor(GENERAL_INPUT)
    const pairs: IContrastPair[] = [{ foreground: 'background', background: 'foreground', required: 21, level: 'error' }]

    const { report, tokens: adjusted } = checkAndAdjust(tokens, pairs)

    expect(findCheck(report.checks, 'background', 'foreground', 'light').status).toBe('fail')
    expect(adjusted.light.background).toEqual(tokens.light.background)
  })

  it('원래 값에서 L을 0.40 넘게 옮기지 않는다', () => {
    // 같은 회색 둘: 글자를 0.40까지 어둡게 해도 4.5에 못 미친다
    const base = createTokensFor(GENERAL_INPUT)
    const gray = { l: 0.9, c: 0, h: 0 }
    const tokens = withColor(withColor(base, 'light', 'muted-foreground', gray), 'light', 'muted', gray)
    const pairs: IContrastPair[] = [{ foreground: 'muted-foreground', background: 'muted', required: 4.5, level: 'error' }]
    const atLimit = { l: gray.l - MAX_L_SHIFT, c: 0, h: 0 }

    const { report, tokens: adjusted } = checkAndAdjust(tokens, pairs)

    expect(getContrastRatio(atLimit, gray)).toBeLessThan(4.5)
    expect(findCheck(report.checks, 'muted-foreground', 'muted', 'light').status).toBe('fail')
    expect(adjusted.light['muted-foreground']).toEqual(gray)
  })

  it('warn 등급 쌍은 미달이어도 보정하지 않고 warn으로 남기며 passed에 영향을 주지 않는다', () => {
    const tokens = createTokensFor(GENERAL_INPUT)
    const pairs = CONTRAST_PAIRS.filter(pair => pair.foreground === 'border' && pair.background === 'background')

    const result = checkAndAdjust(tokens, pairs)

    expect(result.report.checks.map(check => [check.status, check.adjusted])).toEqual([
      ['warn', false],
      ['warn', false],
    ])
    expect(result.report.checks.every(check => check.ratio < 3)).toBe(true)
    expect(result.report.passed).toBe(true)
    expect(toPlain(result.tokens)).toEqual(toPlain(tokens))
  })

  it('기본 검사 쌍에서도 border/background는 미달이면 warn이고 passed는 fail 유무로만 정해진다', () => {
    const tokens = createTokensFor(GENERAL_INPUT)

    const { report } = checkAndAdjust(tokens)

    const borderChecks = report.checks.filter(check => check.foreground === 'border' && check.background === 'background')
    expect(borderChecks.map(check => check.status)).toEqual(['warn', 'warn'])
    expect(report.passed).toBe(!report.checks.some(check => check.status === 'fail'))
  })

  it('다른 쌍의 보정으로 깨진 쌍은 전체 재검사에서 찾아 다시 보정한다', () => {
    // 1번 쌍은 처음에 통과하지만, 2번 쌍이 muted를 어둡게 옮기면 깨진다. 재검사 후 다음 회차에서 foreground를 옮겨 다시 통과시킨다
    const tokens = createTokensFor(GENERAL_INPUT)
    const pairs: IContrastPair[] = [
      { foreground: 'foreground', background: 'muted', required: 7, level: 'error' },
      { foreground: 'muted', background: 'background', required: 2.5, level: 'error' },
    ]

    const { report, tokens: adjusted } = checkAndAdjust(tokens, pairs)

    const first = findCheck(report.checks, 'foreground', 'muted', 'light')
    const second = findCheck(report.checks, 'muted', 'background', 'light')
    expect(first.initialRatio).toBeGreaterThanOrEqual(7)
    expect(first.status).toBe('adjusted')
    expect(first.adjustedToken).toBe('foreground')
    expect(second.status).toBe('adjusted')
    expect(second.adjustedToken).toBe('muted')
    expect(getContrastRatio(adjusted.light.foreground, adjusted.light.muted)).toBeGreaterThanOrEqual(7)
    // dark에서는 muted가 밝아지며 깨진 1번 쌍을 다시 보정하려면 foreground(N-50)를 더 밝혀야 하는데 L = 1에서도 7에 못 미친다
    expect(findCheck(report.checks, 'foreground', 'muted', 'dark').status).toBe('fail')
    expect(report.passed).toBe(false)
  })

  it('같은 토큰을 반대로 끄는 쌍들은 3회 반복 뒤에도 미달이면 fail로 남기고 끝난다', () => {
    // dark destructive-foreground를 white로 바꿔 넣는다(SEM-01이 N-950으로 정하기 전의 값). 그러면 destructive는 어두운 background에서는
    // 밝아야 하고 고정 글자색 white 아래에서는 어두워야 한다. white와 N-950 사이 대비(약 17.3)가 4.5 × 4.5 = 20.25보다 작아 둘을 함께 만족할 수 없다
    const base = createTokensFor(GENERAL_INPUT)
    const tokens = withColor(base, 'dark', 'destructive-foreground', { l: 1, c: 0, h: 0 })
    const pairs = CONTRAST_PAIRS.filter(pair => pair.foreground === 'destructive' || pair.background === 'destructive')

    const { report } = checkAndAdjust(tokens, pairs)

    const darkStatuses = report.checks.filter(check => check.mode === 'dark').map(check => check.status)
    expect(getContrastRatio({ l: 1, c: 0, h: 0 }, tokens.dark.background)).toBeLessThan(4.5 * 4.5)
    expect(darkStatuses).toContain('fail')
    expect(report.passed).toBe(false)
  })
})

describe('checkAndAdjust 원칙 (CON-06, P-01, P-03)', () => {
  it('얼린 입력 토큰과 검사 쌍을 바꾸지 않고 새 객체를 돌려준다', () => {
    const tokens = createTokensFor(createInput('#ff0000', 'finance', 'kr'))
    const before = toPlain(tokens)
    deepFreeze(tokens.light)
    deepFreeze(tokens.dark)
    Object.freeze(tokens)
    const pairs = deepFreeze(CONTRAST_PAIRS.map(pair => ({ ...pair })))

    const result = checkAndAdjust(tokens, pairs)

    expect(toPlain(tokens)).toEqual(before)
    expect(result.tokens).not.toBe(tokens)
    expect(result.tokens.light).not.toBe(tokens.light)
    expect(result.tokens.light.primary).not.toBe(tokens.light.primary)
  })

  it('같은 입력을 두 번 넣으면 토큰과 리포트가 완전히 같다', () => {
    const first = checkAndAdjust(createTokensFor(FINANCE_GLOBAL_INPUT))
    const second = checkAndAdjust(createTokensFor(FINANCE_GLOBAL_INPUT))

    expect(second.report).toEqual(first.report)
    expect(toPlain(second.tokens)).toEqual(toPlain(first.tokens))
  })

  it('radius와 fixedForeground를 그대로 옮긴다', () => {
    const tokens = createTokensFor(FINANCE_KR_INPUT)

    const result = checkAndAdjust(tokens)

    expect(result.tokens.radius).toBe(tokens.radius)
    expect([...result.tokens.fixedForeground]).toEqual([...tokens.fixedForeground])
  })
})

describe('checkAndAdjust 대표 입력 (DONE-02 사전 확인)', () => {
  it.each([
    ['#2563eb finance kr', FINANCE_KR_INPUT],
    ['#facc15 finance global', FINANCE_GLOBAL_INPUT],
    ['#2563eb general', GENERAL_INPUT],
    ['#16a34a general', createInput('#16a34a', 'general')],
    ['#7c3aed general', createInput('#7c3aed', 'general')],
  ])('%s를 넣으면 리포트가 passed: true다', (_label, input) => {
    const tokens = createTokensFor(input)

    const { report } = checkAndAdjust(tokens)

    const failed = report.checks.filter(check => check.status === 'fail').map(check => `${check.foreground}/${check.background} ${check.mode}`)
    expect(failed).toEqual([])
    expect(report.passed).toBe(true)
  })
})

describe('checkAndAdjust 결과물 값 기준 판정 (CON-04, CON-05, PAL-04, P-03)', () => {
  it.each([
    '#338800',
    '#667799',
    '#cc5588',
  ])('%s finance 결과의 theme.css 값으로 잰 pass·adjusted 대비가 기준 이상이다 (반올림 전 값으로만 통과하던 입력)', brandColor => {
    const input = { brandColor, domain: 'finance', priceConvention: 'kr' }

    const { contrastProblems } = findWrittenValueProblems(input)

    expect(contrastProblems).toEqual([])
  })

  it('#000000 finance 결과의 theme.css 색이 모두 sRGB 범위 안이다 (반올림으로 C가 오르던 red-100)', () => {
    const input = { brandColor: '#000000', domain: 'finance', priceConvention: 'kr' }

    const { gamutProblems } = findWrittenValueProblems(input)

    expect(gamutProblems).toEqual([])
  })

  it.each([
    'kr',
    'global',
  ])(`17 간격 격자 브랜드색 ${GRID_BRAND_COLORS.length}개 × finance %s 결과물에서 대비 미달 통과와 범위 밖 색이 0건이다`, priceConvention => {
    const inputs = GRID_BRAND_COLORS.map(brandColor => ({ brandColor, domain: 'finance', priceConvention }))

    const problems = inputs.map(findWrittenValueProblems)

    expect(problems.flatMap(problem => problem.contrastProblems)).toEqual([])
    expect(problems.flatMap(problem => problem.gamutProblems)).toEqual([])
  })
})

describe('checkAndAdjust 브랜드색 스윕 (CON-03, CON-04, P-03)', () => {
  it(`브랜드색 ${SWEEP_BRAND_COLORS.length}개 × 도메인·관례 3가지에서 결과가 상태 규칙을 지킨다`, () => {
    const results = SWEEP_INPUTS.map(input => ({ input, tokens: createTokensFor(input) })).map(({ input, tokens }) => ({
      input,
      tokens,
      result: checkAndAdjust(tokens),
    }))

    for (const { input, tokens, result } of results) {
      const label = `${input.brandColor} ${input.domain} ${input.priceConvention ?? ''}`
      const { report } = result
      expect(report.passed, label).toBe(!report.checks.some(check => check.status === 'fail'))
      for (const check of report.checks) {
        const pair = CONTRAST_PAIRS.find(item => item.foreground === check.foreground && item.background === check.background)
        const where = `${label} ${check.foreground}/${check.background} ${check.mode}`
        expect(pair, where).toBeDefined()
        const foreground = getColor(result.tokens, check.mode, check.foreground)
        const background = getColor(result.tokens, check.mode, check.background)
        if (!foreground || !background) throw new Error(`토큰이 없습니다: ${where}`)
        const finalRatio = getContrastRatio(toWrittenColor(foreground), toWrittenColor(background))
        // error 쌍은 pass·adjusted이거나, 아니면 fail로 드러난다
        if (pair?.level === 'error') expect(['pass', 'adjusted', 'fail'], where).toContain(check.status)
        if (pair?.level === 'warn') expect(['pass', 'adjusted', 'warn'], where).toContain(check.status)
        if (check.status === 'pass' || check.status === 'adjusted') expect(finalRatio, where).toBeGreaterThanOrEqual(check.required)
        if (check.status === 'warn' || check.status === 'fail') expect(finalRatio, where).toBeLessThan(check.required)
        expect(check.adjusted, where).toBe(check.status === 'adjusted')
        if (check.status === 'adjusted') {
          const token = check.adjustedToken
          if (!token) throw new Error(`adjustedToken이 없습니다: ${where}`)
          const before = getColor(tokens, check.mode, token)
          const after = getColor(result.tokens, check.mode, token)
          if (!before || !after) throw new Error(`토큰이 없습니다: ${where}`)
          expect(check.from, where).toBe(formatOklch(before))
          expect(check.to, where).toBe(formatOklch(after))
          expect(check.initialRatio, where).toBeDefined()
        }
        if (check.status === 'fail') expect(check.initialRatio, where).toBeDefined()
      }
    }
  })

  it('스윕한 모든 입력에서 기본 검사 쌍의 fail이 없다 (DONE-02, P-03)', () => {
    const failed = SWEEP_INPUTS.flatMap(input =>
      checkAndAdjust(createTokensFor(input))
        .report.checks.filter(check => check.status === 'fail')
        .map(
          check =>
            `${input.brandColor} ${input.domain} ${input.priceConvention ?? ''} ${check.foreground}/${check.background} ${check.mode} ${check.ratio}`
        )
    )

    expect(failed).toEqual([])
  })

  it('보정한 뒤의 모든 토큰 색을 결과물 문자열로 쓴 값이 sRGB 범위 안이고, 옮긴 L은 원래 값에서 0.40 이내다', () => {
    for (const input of SWEEP_INPUTS) {
      const tokens = createTokensFor(input)

      const result = checkAndAdjust(tokens)

      for (const { mode, name, color } of listColors(result.tokens)) {
        const where = `${input.brandColor} ${input.domain} ${mode} ${name}`
        const original = getColor(tokens, mode, name)
        if (!original) throw new Error(`토큰이 없습니다: ${where}`)
        expect(isInSrgbGamut(toWrittenColor(color)), where).toBe(true)
        expect(Math.abs(color.l - original.l), where).toBeLessThanOrEqual(MAX_L_SHIFT + 1e-9)
      }
    }
  })

  it('보정으로 옮긴 토큰은 하나도 빠짐없이 어떤 검사의 adjustedToken으로 리포트에 남는다', () => {
    for (const input of SWEEP_INPUTS) {
      const tokens = createTokensFor(input)

      const result = checkAndAdjust(tokens)

      const changed = listColors(result.tokens)
        .filter(({ mode, name, color }) => {
          const original = getColor(tokens, mode, name)
          return !original || original.l !== color.l || original.c !== color.c || original.h !== color.h
        })
        .map(({ mode, name }) => `${mode} ${name}`)
      const reported = new Set(result.report.checks.filter(check => check.adjustedToken).map(check => `${check.mode} ${check.adjustedToken}`))
      expect(
        changed.filter(key => !reported.has(key)),
        input.brandColor
      ).toEqual([])
    }
  })
})
