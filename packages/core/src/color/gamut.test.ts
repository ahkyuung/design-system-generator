import { describe, expect, it } from 'vitest'

import { clampChromaToSrgbGamut, isInSrgbGamut, isLinearSrgbInGamut, quantizeOklchInSrgbGamut } from './gamut'
import { hexToOklch, quantizeOklch } from './oklch'

const SEARCH_TOLERANCE = 0.0005

describe('isLinearSrgbInGamut (PAL-04)', () => {
  it.each([
    [{ r: 0, g: 0.5, b: 1 }, true],
    [{ r: -0.0001, g: 1.0001, b: 0.5 }, true],
    [{ r: -0.00011, g: 0.5, b: 0.5 }, false],
    [{ r: 0.5, g: 1.00011, b: 0.5 }, false],
    [{ r: 0.5, g: 0.5, b: -0.2 }, false],
    [{ r: Number.NaN, g: 0.5, b: 0.5 }, false],
  ])('선형 sRGB %j이면 범위 안 여부는 %s다', (rgb, expected) => {
    const isInGamut = isLinearSrgbInGamut(rgb)

    expect(isInGamut).toBe(expected)
  })
})

describe('isInSrgbGamut (PAL-04)', () => {
  it.each(['#000000', '#ffffff', '#ff0000', '#00ff00', '#0000ff', '#ff00ff', '#2563eb', '#facc15'])('hex에서 온 색 %s는 범위 안이다', hex => {
    const color = hexToOklch(hex)

    expect(isInSrgbGamut(color)).toBe(true)
  })

  it.each([
    { l: 0.62, c: 0.4, h: 150 },
    { l: 0.97, c: 0.2, h: 0 },
    { l: 0.22, c: 0.3, h: 90 },
  ])('sRGB로 표현할 수 없는 %j는 범위 밖이다', color => {
    const isInGamut = isInSrgbGamut(color)

    expect(isInGamut).toBe(false)
  })
})

describe('clampChromaToSrgbGamut (PAL-04)', () => {
  it('범위 안의 색이면 값을 그대로 돌려준다', () => {
    const color = { l: 0.62, c: 0.1, h: 262.9 }

    const clamped = clampChromaToSrgbGamut(color)

    expect(clamped).toEqual(color)
  })

  it.each([
    { l: 0.62, c: 0.4, h: 150 },
    { l: 0.97, c: 0.2, h: 0 },
    { l: 0.22, c: 0.3, h: 90 },
    { l: 0.705, c: 0.5, h: 328 },
    { l: 0.3, c: 0.37, h: 264 },
  ])('범위 밖의 %j이면 L과 H는 그대로 두고 C만 줄여 범위 안에 넣는다', color => {
    const clamped = clampChromaToSrgbGamut(color)

    expect(clamped.l).toBe(color.l)
    expect(clamped.h).toBe(color.h)
    expect(clamped.c).toBeLessThan(color.c)
    expect(isInSrgbGamut(clamped)).toBe(true)
  })

  it.each([
    { l: 0.62, c: 0.4, h: 150 },
    { l: 0.97, c: 0.2, h: 0 },
    { l: 0.22, c: 0.3, h: 90 },
  ])('줄인 C는 허용 오차 안에서 가장 큰 값이다 (%j)', color => {
    const clamped = clampChromaToSrgbGamut(color)

    const isNextInGamut = isInSrgbGamut({ ...clamped, c: clamped.c + SEARCH_TOLERANCE })

    expect(isNextInGamut).toBe(false)
  })

  it('얼린 색을 넣어도 입력을 바꾸지 않는다', () => {
    const color = Object.freeze({ l: 0.62, c: 0.4, h: 150 })

    const clamped = clampChromaToSrgbGamut(color)

    expect(color).toEqual({ l: 0.62, c: 0.4, h: 150 })
    expect(clamped).not.toBe(color)
  })
})

describe('quantizeOklchInSrgbGamut (PAL-01, PAL-04)', () => {
  const isOnGrid = (color: { l: number; c: number; h: number }) => {
    const quantized = quantizeOklch(color)
    return quantized.l === color.l && quantized.c === color.c && quantized.h === color.h
  }

  it('반올림하면 C가 올라 범위를 넘는 색(finance red-100)은 격자 위에서 C를 내려 범위 안에 넣는다', () => {
    const red100 = clampChromaToSrgbGamut({ l: 0.935, c: 0.044, h: 25 })

    const fitted = quantizeOklchInSrgbGamut(red100)

    expect(isInSrgbGamut(quantizeOklch(red100))).toBe(false)
    expect(isInSrgbGamut(fitted)).toBe(true)
    expect(isOnGrid(fitted)).toBe(true)
    expect(fitted).toEqual({ l: 0.935, c: 0.032, h: 25 })
  })

  it('L 0~1, 색상각 5도, C 0~0.4의 모든 조합이 격자 위에 있고 sRGB 범위 안이다', () => {
    const colors = Array.from({ length: 101 }, (_, l) =>
      Array.from({ length: 72 }, (_, h) => Array.from({ length: 9 }, (_, c) => ({ l: l / 100, c: c * 0.05, h: h * 5 })))
    ).flat(2)

    const fitted = colors.map(quantizeOklchInSrgbGamut)

    expect(fitted.filter(color => !isInSrgbGamut(color) || !isOnGrid(color))).toEqual([])
  })

  it('격자 위에 있고 범위 안인 색은 그대로 둔다', () => {
    const color = { l: 0.546, c: 0.215, h: 262.9 }

    const fitted = quantizeOklchInSrgbGamut(color)

    expect(fitted).toEqual(color)
    expect(fitted).not.toBe(color)
  })

  it('한 번 맞춘 색을 다시 맞춰도 같은 값이다', () => {
    const once = quantizeOklchInSrgbGamut({ l: 0.62, c: 0.4, h: 150 })

    const twice = quantizeOklchInSrgbGamut(once)

    expect(twice).toEqual(once)
  })
})
