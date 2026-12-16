import { describe, expect, it } from 'vitest'

import { parseOklch } from './__fixtures__/outputColors'
import type { IOklch } from './color/color.interface'
import { isInSrgbGamut } from './color/gamut'
import { formatOklch, hexToOklch } from './color/oklch'
import { normalizeInput } from './input'
import type { TPalette, TPaletteSet } from './palette'
import { createPalette, createPalettes } from './palette'
import { PALETTE_STEPS } from './palette.constant'

// 스펙 표를 상수에서 가져오지 않고 그대로 옮겨 적음. 상수가 스펙과 어긋나면 여기서 잡힘
const SPEC_LIGHTNESS = { 50: 0.97, 100: 0.935, 200: 0.875, 300: 0.795, 400: 0.705, 500: 0.62, 600: 0.54, 700: 0.46, 800: 0.38, 900: 0.3, 950: 0.22 }
const SPEC_CHROMA_FACTOR = { 50: 0.12, 100: 0.22, 200: 0.4, 300: 0.62, 400: 0.85, 500: 1, 600: 1, 700: 0.9, 800: 0.75, 900: 0.6, 950: 0.45 }
const SPEC_DOMAIN_HUES = { red: 25, amber: 75, green: 150, blue: 255 }

const FINANCE_INPUT = { brandColor: '#2563eb', name: 'acme-bank', domain: 'finance' } as const
const GENERAL_INPUT = { brandColor: '#2563eb', name: 'acme-bank' } as const

const getColors = (palette: TPalette) => PALETTE_STEPS.map(step => palette[step])

/** 결과물(테마 CSS·디자인 문서·화면)에 쓰인 문자열을 다시 읽은 색. 범위 판정은 내부 값이 아니라 이 값으로 함 */
const toWrittenColor = (color: IOklch) => parseOklch(formatOklch(color))

const getPaletteList = (palettes: TPaletteSet) =>
  [palettes.brand, palettes.neutral, palettes.red, palettes.amber, palettes.green, palettes.blue].filter(palette => palette !== undefined)

describe('PALETTE_STEPS (PAL-02)', () => {
  it('단계는 50부터 950까지 11개다', () => {
    expect(PALETTE_STEPS).toEqual([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950])
  })
})

describe('createPalette (PAL-02~04)', () => {
  it.each([
    [262.9, 0.215],
    [25, 0.2],
    [0, 0],
    [142.5, 0.37],
  ])('색상각 %s, 채도 %s이면 단계별 L이 PAL-02 표와 같다', (hue, chroma) => {
    const palette = createPalette(hue, chroma)

    expect(PALETTE_STEPS.map(step => palette[step].l)).toEqual(PALETTE_STEPS.map(step => SPEC_LIGHTNESS[step]))
  })

  it('범위 안에 들어가는 채도이면 단계별 C는 기준 채도 × PAL-03 계수를 소수 셋째 자리로 반올림한 값이다', () => {
    const chroma = 0.04

    const palette = createPalette(262.9, chroma)

    for (const step of PALETTE_STEPS) {
      expect(palette[step].c).toBe(Number((chroma * SPEC_CHROMA_FACTOR[step]).toFixed(3)))
    }
  })

  it('flatChroma이면 계수 없이 모든 단계의 C가 기준 채도다', () => {
    const palette = createPalette(262.9, 0.012, { flatChroma: true })

    expect(getColors(palette).map(color => color.c)).toEqual(PALETTE_STEPS.map(() => 0.012))
  })

  it('모든 단계의 H는 넣은 색상각 그대로다', () => {
    const palette = createPalette(142.5, 0.37)

    expect(getColors(palette).map(color => color.h)).toEqual(PALETTE_STEPS.map(() => 142.5))
  })

  it('범위 밖으로 나가는 단계는 C를 줄이고 기준 채도 × 계수보다 크지 않다', () => {
    const chroma = 0.37

    const palette = createPalette(142.5, chroma)

    for (const step of PALETTE_STEPS) {
      expect(palette[step].c).toBeLessThanOrEqual(chroma * SPEC_CHROMA_FACTOR[step])
    }
    expect(palette[500].c).toBeLessThan(chroma)
  })

  it('여러 색상각과 채도의 모든 단계를 결과물 문자열로 쓴 값이 sRGB 범위 안이다', () => {
    const hues = Array.from({ length: 72 }, (_, index) => index * 5)
    const chromas = [0, 0.012, 0.03, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.37, 0.5]

    const colors = hues.flatMap(hue => chromas.flatMap(chroma => getColors(createPalette(hue, chroma))))
    const outOfGamut = colors.map(toWrittenColor).filter(color => !isInSrgbGamut(color))

    expect(colors).toHaveLength(72 * 11 * 11)
    expect(outOfGamut).toEqual([])
  })

  it('단계 값은 결과물에 쓰는 격자 값 그대로라 문자열로 썼다가 읽어도 같다 (PAL-01)', () => {
    const palette = createPalette(25, 0.2)

    const colors = getColors(palette)

    expect(colors).toEqual(colors.map(toWrittenColor))
  })
})

describe('createPalettes (PAL-01~05, SEM-02)', () => {
  it('general이면 brand와 neutral만 만든다', () => {
    const palettes = createPalettes(normalizeInput(GENERAL_INPUT))

    expect(Object.keys(palettes)).toEqual(['brand', 'neutral'])
  })

  it('finance이면 brand, neutral과 도메인 팔레트 4개를 만든다', () => {
    const palettes = createPalettes(normalizeInput(FINANCE_INPUT))

    expect(Object.keys(palettes)).toEqual(['brand', 'neutral', 'red', 'amber', 'green', 'blue'])
  })

  it('brand는 입력 색의 H와 C로 만든다', () => {
    const brand = hexToOklch('#2563eb')

    const palettes = createPalettes(normalizeInput(GENERAL_INPUT))

    expect(palettes.brand).toEqual(createPalette(brand.h, brand.c))
  })

  it('neutral은 입력 색의 H(소수 첫째 자리)와 계수 없는 C 0.012로 만든다', () => {
    const brand = hexToOklch('#2563eb')

    const palettes = createPalettes(normalizeInput(GENERAL_INPUT))

    expect(getColors(palettes.neutral)).toEqual(PALETTE_STEPS.map(step => ({ l: SPEC_LIGHTNESS[step], c: 0.012, h: Number(brand.h.toFixed(1)) })))
  })

  it.each([
    ['red', SPEC_DOMAIN_HUES.red],
    ['amber', SPEC_DOMAIN_HUES.amber],
    ['green', SPEC_DOMAIN_HUES.green],
    ['blue', SPEC_DOMAIN_HUES.blue],
  ] as const)('finance의 %s 팔레트는 색상각 %s, 기준 채도 0.20으로 만든다', (name, hue) => {
    const palettes = createPalettes(normalizeInput(FINANCE_INPUT))

    const palette = palettes[name]

    expect(palette).toEqual(createPalette(hue, 0.2))
  })

  it.each([
    '#2563eb',
    '#facc15',
    '#00ff00',
    '#ff00ff',
    '#ff0000',
    '#0000ff',
    '#00ffff',
    '#808080',
    '#000000',
    '#ffffff',
  ])('%s finance 입력의 모든 팔레트 모든 단계를 결과물 문자열로 쓴 값이 sRGB 범위 안이다', brandColor => {
    const palettes = createPalettes(normalizeInput({ ...FINANCE_INPUT, brandColor }))

    const colors = getPaletteList(palettes).flatMap(getColors)

    expect(colors).toHaveLength(6 * 11)
    expect(colors.map(toWrittenColor).filter(color => !isInSrgbGamut(color))).toEqual([])
  })

  it.each(['#808080', '#000000', '#ffffff', '#7f7f80'])('무채색 입력 %s이면 brand와 neutral 모두 C = 0, H = 0이다 (PAL-05)', brandColor => {
    const palettes = createPalettes(normalizeInput({ ...GENERAL_INPUT, brandColor }))

    const colors = [...getColors(palettes.brand), ...getColors(palettes.neutral)]

    expect(colors).toEqual([...PALETTE_STEPS, ...PALETTE_STEPS].map(step => ({ l: SPEC_LIGHTNESS[step], c: 0, h: 0 })))
  })

  it('무채색 입력이어도 finance 도메인 팔레트는 그대로 만든다 (PAL-05)', () => {
    const palettes = createPalettes(normalizeInput({ ...FINANCE_INPUT, brandColor: '#808080' }))

    expect(palettes.red).toEqual(createPalette(25, 0.2))
  })

  it('같은 입력으로 두 번 만들면 깊이 같은 결과가 나온다 (P-01)', () => {
    const input = normalizeInput(FINANCE_INPUT)

    const first = createPalettes(input)
    const second = createPalettes(input)

    expect(second).toEqual(first)
  })

  it('얼린 입력을 넣어도 입력을 바꾸지 않는다', () => {
    const input = Object.freeze(normalizeInput(FINANCE_INPUT))

    createPalettes(input)

    expect(input).toEqual(normalizeInput(FINANCE_INPUT))
  })
})
