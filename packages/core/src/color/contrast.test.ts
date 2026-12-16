import { describe, expect, it } from 'vitest'

import { getContrastRatio, getRelativeLuminance } from './contrast'
import { hexToOklch } from './oklch'

const WHITE = { l: 1, c: 0, h: 0 }
const BLACK = { l: 0, c: 0, h: 0 }

/**
 * WCAG 2.x 정의를 hex에서 바로 옮긴 별도 구현. 구현 쪽(OKLCH → 선형 sRGB 경로)과 결과를 맞춰 봄
 * 0.04045 경계는 WCAG 2.2 본문 값. https://www.w3.org/TR/WCAG22/#dfn-relative-luminance
 */
const getHexRelativeLuminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(start => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * (r ?? Number.NaN) + 0.7152 * (g ?? Number.NaN) + 0.0722 * (b ?? Number.NaN)
}

describe('getRelativeLuminance (CON-01)', () => {
  it('흰색이면 1, 검정이면 0이다', () => {
    const luminances = [getRelativeLuminance(WHITE), getRelativeLuminance(BLACK)]

    expect(luminances[0]).toBeCloseTo(1, 12)
    expect(luminances[1]).toBe(0)
  })

  it.each([
    '#2563eb',
    '#facc15',
    '#1e3a8a',
    '#777777',
    '#ff0000',
    '#00ff00',
    '#0000ff',
    '#808080',
    '#010101',
    '#0a0a0a',
  ])('%s이면 hex에서 WCAG 정의로 바로 계산한 값과 같다', hex => {
    const luminance = getRelativeLuminance(hexToOklch(hex))

    // OKLab 행렬 계수가 소수 10자리까지라 hex → OKLCH → 선형 sRGB 왕복에 1e-8 수준 오차가 남는다
    expect(luminance).toBeCloseTo(getHexRelativeLuminance(hex), 7)
  })

  it('sRGB 범위를 아주 조금 넘는 채널은 잘라서 계산한다', () => {
    const luminance = getRelativeLuminance({ l: 1.0001, c: 0, h: 0 })

    expect(luminance).toBe(1)
  })
})

describe('getContrastRatio (CON-01)', () => {
  it('흰색과 검정이면 순서와 관계없이 21이다', () => {
    const ratios = [getContrastRatio(WHITE, BLACK), getContrastRatio(BLACK, WHITE)]

    expect(ratios[0]).toBeCloseTo(21, 10)
    expect(ratios[1]).toBeCloseTo(21, 10)
  })

  it.each([WHITE, BLACK, hexToOklch('#2563eb'), hexToOklch('#facc15'), { l: 0.62, c: 0.2, h: 25 }])('같은 색 %j이면 1이다', color => {
    const ratio = getContrastRatio(color, { ...color })

    expect(ratio).toBe(1)
  })

  // 외부 계산기 값: WebAIM Contrast Checker https://webaim.org/resources/contrastchecker/
  // 네트워크로 다시 조회하지 않고 널리 인용되는 값을 옮겼다. 각 값은 WCAG 2.x 식으로 40자리 정밀도 손계산을 해서 교차 확인했다
  // (괄호 안이 손계산 값). 셋째 자리가 4 이하라 반올림하는 계산기와 버리는 계산기가 같은 값을 보이는 쌍만 골랐다.
  it.each([
    ['#767676', '#ffffff', 4.54], // (4.54222…) AA 본문 기준을 겨우 넘는 회색으로 자주 인용되는 값
    ['#757575', '#ffffff', 4.61], // (4.60751…)
    ['#0000ff', '#ffffff', 8.59], // (8.59247…)
    ['#2563eb', '#ffffff', 5.17], // (5.16855…) Tailwind blue-600, 대표 입력 색
    ['#000000', '#767676', 4.62], // (4.62328…)
    ['#0000ff', '#ffff00', 8.0], // (8.00163…)
  ])('%s와 %s이면 외부 계산기 값 %d와 소수 둘째 자리까지 같다', (foreground, background, expected) => {
    const ratio = getContrastRatio(hexToOklch(foreground), hexToOklch(background))

    expect(Number(ratio.toFixed(2))).toBe(expected)
  })

  it('#ff0000과 #ffffff이면 둘째 자리에서 반올림해 4.00이다', () => {
    // 손계산 값은 3.99847…다. 반올림하면 4.00이고, 표시값을 버림하는 계산기(WebAIM이 그렇게 표시한다고 알려져 있다)에서는 3.99로 보일 수 있다.
    // 그래서 위 "외부 계산기와 같은 쌍" 목록과 따로 두고, 반올림 전 값으로 확인한다
    const ratio = getContrastRatio(hexToOklch('#ff0000'), hexToOklch('#ffffff'))

    // OKLab 행렬 계수가 소수 10자리까지라 hex → OKLCH → 선형 sRGB 왕복에 1e-7 수준 오차가 남는다
    expect(ratio).toBeCloseTo(3.998476770754, 6)
    expect(Number(ratio.toFixed(2))).toBe(4)
  })

  it('앞뒤를 바꿔도 같은 값이다', () => {
    const foreground = hexToOklch('#2563eb')
    const background = hexToOklch('#facc15')

    const ratio = getContrastRatio(foreground, background)

    expect(getContrastRatio(background, foreground)).toBe(ratio)
  })

  it('(밝은 쪽 휘도 + 0.05) / (어두운 쪽 휘도 + 0.05)이고 반올림하지 않는다', () => {
    const lighter = getHexRelativeLuminance('#ffffff')
    const darker = getHexRelativeLuminance('#2563eb')

    const ratio = getContrastRatio(hexToOklch('#2563eb'), hexToOklch('#ffffff'))

    expect(ratio).toBeCloseTo((lighter + 0.05) / (darker + 0.05), 6)
    expect(ratio).not.toBe(Number(ratio.toFixed(2)))
  })

  it('얼린 색을 넣어도 입력을 바꾸지 않는다', () => {
    const foreground = Object.freeze({ l: 0.3, c: 0.1, h: 260 })
    const background = Object.freeze({ l: 0.9, c: 0.05, h: 90 })

    getContrastRatio(foreground, background)

    expect([foreground, background]).toEqual([
      { l: 0.3, c: 0.1, h: 260 },
      { l: 0.9, c: 0.05, h: 90 },
    ])
  })
})
