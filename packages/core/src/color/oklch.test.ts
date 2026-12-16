import { describe, expect, it } from 'vitest'

import {
  formatOklch,
  hexToOklch,
  hexToRgb,
  isAchromatic,
  linearToSrgb,
  oklchToHex,
  oklchToOklab,
  quantizeOklch,
  rgbToHex,
  srgbToLinear,
} from './oklch'

const ROUND_TRIP_COLORS = [
  '#000000',
  '#ffffff',
  '#808080',
  '#ff0000',
  '#00ff00',
  '#0000ff',
  '#ffff00',
  '#00ffff',
  '#ff00ff',
  '#010101',
  '#fefefe',
  '#010000',
  '#00fe01',
  '#2563eb',
  '#facc15',
  '#7654cd',
] as const

const getChannels = (hex: string) => [1, 3, 5].map(start => Number.parseInt(hex.slice(start, start + 2), 16))

const getMaxChannelDiff = (expected: string, actual: string) => {
  const expectedChannels = getChannels(expected)
  const actualChannels = getChannels(actual)
  return Math.max(...expectedChannels.map((channel, index) => Math.abs(channel - (actualChannels[index] ?? Number.NaN))))
}

describe('hex와 sRGB 변환 (PAL-01)', () => {
  it('hex를 넣으면 채널마다 0~1 값으로 바꾼다', () => {
    const rgb = hexToRgb('#ff8000')

    expect(rgb).toEqual({ r: 1, g: 128 / 255, b: 0 })
  })

  it('0~1 밖의 값은 잘라서 hex로 쓴다', () => {
    const hex = rgbToHex({ r: 1.00009, g: -0.00009, b: 0.5 })

    expect(hex).toBe('#ff0080')
  })

  it.each([0, 0.02, 0.04045, 0.0405, 0.5, 1])('sRGB 값 %s를 선형으로 바꿨다가 되돌리면 원래 값이다', value => {
    const linear = srgbToLinear(value)

    const restored = linearToSrgb(linear)

    // sRGB 표준의 두 경계값(0.04045, 0.0031308)은 서로 정확히 맞물리지 않아 경계 근처에서 3e-8 정도 어긋난다. 0~255 기준으로는 1e-5 수준이다
    expect(restored).toBeCloseTo(value, 7)
  })

  it('sRGB 0과 1은 선형에서도 0과 1이다', () => {
    const values = [srgbToLinear(0), srgbToLinear(1), linearToSrgb(0), linearToSrgb(1)]

    // 1.055 × 1 − 0.055는 부동소수로 0.9999999999999999가 된다
    expect(values.map(value => value.toFixed(12))).toEqual(['0.000000000000', '1.000000000000', '0.000000000000', '1.000000000000'])
  })

  it('음수 선형 값은 부호를 지켜 sRGB로 바꾼다', () => {
    const value = linearToSrgb(-0.5)

    expect(value).toBeCloseTo(-linearToSrgb(0.5), 12)
  })
})

describe('hexToOklch · oklchToHex 왕복 (PAL-01)', () => {
  it.each(ROUND_TRIP_COLORS)('%s를 OKLCH로 바꿨다가 되돌리면 채널당 차이가 1 이하다', hex => {
    const oklch = hexToOklch(hex)

    const restored = oklchToHex(oklch)

    expect(getMaxChannelDiff(hex, restored)).toBeLessThanOrEqual(1)
  })

  it('17 간격 격자의 모든 색(4096개)도 왕복 차이가 채널당 1 이하다', () => {
    const levels = Array.from({ length: 16 }, (_, index) => (index * 17).toString(16).padStart(2, '0'))
    const hexes = levels.flatMap(r => levels.flatMap(g => levels.map(b => `#${r}${g}${b}`)))

    const maxDiff = Math.max(...hexes.map(hex => getMaxChannelDiff(hex, oklchToHex(hexToOklch(hex)))))

    expect(hexes).toHaveLength(4096)
    expect(maxDiff).toBeLessThanOrEqual(1)
  })

  it('#abc 같은 3자리 hex도 6자리와 같은 값으로 바꾼다', () => {
    const short = hexToOklch('#abc')

    const long = hexToOklch('#aabbcc')

    expect(short).toEqual(long)
  })
})

describe('hexToOklch 외부 기준값 (PAL-01)', () => {
  it('#ffffff는 L=1, C=0이다', () => {
    // 기준: OKLab 정의상 D65 흰색은 L=1, a=b=0 (https://bottosson.github.io/posts/oklab/ "Table of example XYZ and Oklab pairs" 첫 행)
    const white = hexToOklch('#ffffff')

    expect(white.l).toBeCloseTo(1, 6)
    expect(white.c).toBeLessThan(1e-6)
  })

  it('#000000은 L=0, C=0이다', () => {
    const black = hexToOklch('#000000')

    expect(black).toEqual({ l: 0, c: 0, h: 0 })
  })

  it.each([
    // 기준: CSS Color Module Level 4, §7.3 Examples of HSL Colors
    // "In OkLCh, sRGB blue is oklch(0.452 0.313 264.1) while sRGB yellow is oklch(0.968 0.211 109.8)."
    // https://www.w3.org/TR/css-color-4/#hsl-examples
    ['#0000ff', 'oklch(0.452 0.313 264.1)'],
    ['#ffff00', 'oklch(0.968 0.211 109.8)'],
    // 기준: 이 저장소 palette.md PAL-01 출력 형식 예시
    ['#2563eb', 'oklch(0.546 0.215 262.9)'],
  ])('%s는 공개된 값 %s와 같다', (hex, expected) => {
    const oklch = hexToOklch(hex)

    const formatted = formatOklch(oklch)

    expect(formatted).toBe(expected)
  })

  it('#7654cd의 OKLab 값은 CSS Color 4 예시와 소수 여섯째 자리까지 같다', () => {
    // 기준: CSS Color Module Level 4, §10.9 The Predefined CIE XYZ Color Spaces
    // "#7654CD" = "oklab(54.43237% 0.0681665 -0.1656703)" https://www.w3.org/TR/css-color-4/#predefined-xyz
    const oklab = oklchToOklab(hexToOklch('#7654cd'))

    expect(oklab.l).toBeCloseTo(0.5443237, 6)
    expect(oklab.a).toBeCloseTo(0.0681665, 6)
    expect(oklab.b).toBeCloseTo(-0.1656703, 6)
  })

  it('색상각은 0 이상 360 미만이다', () => {
    const hues = ROUND_TRIP_COLORS.map(hex => hexToOklch(hex).h)

    expect(hues.every(hue => hue >= 0 && hue < 360)).toBe(true)
  })
})

describe('formatOklch (PAL-01)', () => {
  it.each([
    [{ l: 0.5461497233, c: 0.2152077481, h: 262.8809171409 }, 'oklch(0.546 0.215 262.9)'],
    [{ l: 0.985, c: 0, h: 0 }, 'oklch(0.985 0 0)'],
    [{ l: 1, c: 0, h: 0 }, 'oklch(1 0 0)'],
  ])('%j이면 %s로 쓴다', (color, expected) => {
    const formatted = formatOklch(color)

    expect(formatted).toBe(expected)
  })

  it('C가 0이면 색상각과 관계없이 H를 0으로 쓴다', () => {
    const formatted = formatOklch({ l: 0.985, c: 0, h: 123.4 })

    expect(formatted).toBe('oklch(0.985 0 0)')
  })

  it('C가 반올림으로 0이 되면 H를 0으로 쓴다', () => {
    const formatted = formatOklch({ l: 0.6, c: 0.00049, h: 250 })

    expect(formatted).toBe('oklch(0.6 0 0)')
  })

  it('끝자리 0은 쓰지 않는다', () => {
    const formatted = formatOklch({ l: 0.97, c: 0.0120001, h: 262.04 })

    expect(formatted).toBe('oklch(0.97 0.012 262)')
  })

  it.each([
    [{ l: -0.0001, c: 0, h: 0 }, 'oklch(0 0 0)'],
    [{ l: -0, c: -0, h: -0 }, 'oklch(0 0 0)'],
    [{ l: 0.5, c: 0.1, h: -0.01 }, 'oklch(0.5 0.1 0)'],
  ])('반올림 결과가 -0이면 0으로 쓴다 (%j)', (color, expected) => {
    const formatted = formatOklch(color)

    expect(formatted).toBe(expected)
  })

  it('H가 반올림으로 360이 되면 0으로 쓴다', () => {
    const formatted = formatOklch({ l: 0.5, c: 0.1, h: 359.96 })

    expect(formatted).toBe('oklch(0.5 0.1 0)')
  })

  it('L이 1을 아주 조금 넘어도 1로 쓴다', () => {
    const formatted = formatOklch({ l: 1.0000001, c: 0, h: 0 })

    expect(formatted).toBe('oklch(1 0 0)')
  })
})

describe('quantizeOklch (PAL-01)', () => {
  const GRID_COLORS = Array.from({ length: 16 ** 3 }, (_, index) => {
    const channels = [Math.floor(index / 256), Math.floor(index / 16) % 16, index % 16].map(value => (value * 17).toString(16).padStart(2, '0'))
    return hexToOklch(`#${channels.join('')}`)
  })
  const EDGE_COLORS = [
    { l: 0.5461497233, c: 0.2152077481, h: 262.8809171409 },
    { l: 0.6, c: 0.00049, h: 250 },
    { l: 0.5, c: 0.1, h: 359.96 },
    { l: 0.5, c: 0.1, h: -0.01 },
    { l: -0.0001, c: 0, h: 0 },
    { l: 1.0000001, c: 0, h: 0 },
    { l: 0.935, c: 0.0325, h: 25 },
    { l: 0.0005, c: 0.0005, h: 0.05 },
  ]

  it('17 간격 격자 4096색과 경계값을 양자화해 formatOklch로 쓰면 양자화하지 않고 쓴 것과 같다', () => {
    const mismatched = [...GRID_COLORS, ...EDGE_COLORS].filter(color => formatOklch(quantizeOklch(color)) !== formatOklch(color))

    expect(mismatched).toEqual([])
  })

  it('양자화한 값을 다시 양자화해도 같은 값이다', () => {
    const changed = [...GRID_COLORS, ...EDGE_COLORS].map(quantizeOklch).filter(color => {
      const again = quantizeOklch(color)
      return again.l !== color.l || again.c !== color.c || again.h !== color.h
    })

    expect(changed).toEqual([])
  })

  it('양자화한 값은 formatOklch 문자열을 다시 읽은 값과 같다', () => {
    const color = { l: 0.5461497233, c: 0.2152077481, h: 262.8809171409 }

    const quantized = quantizeOklch(color)

    expect(quantized).toEqual({ l: 0.546, c: 0.215, h: 262.9 })
  })

  it.each([
    [
      { l: 0.6, c: 0.00049, h: 250 },
      { l: 0.6, c: 0, h: 0 },
    ],
    [
      { l: 0.5, c: 0.1, h: 359.96 },
      { l: 0.5, c: 0.1, h: 0 },
    ],
    [
      { l: -0, c: -0, h: -0 },
      { l: 0, c: 0, h: 0 },
    ],
  ])('%j이면 formatOklch와 같은 규칙으로 %j가 된다', (color, expected) => {
    const quantized = quantizeOklch(color)

    expect(Object.is(quantized.l, -0) || Object.is(quantized.c, -0) || Object.is(quantized.h, -0)).toBe(false)
    expect(quantized).toEqual(expected)
  })
})

describe('isAchromatic (PAL-05)', () => {
  it.each(['#808080', '#000000', '#ffffff', '#7f7f80'])('%s는 무채색이다', hex => {
    const color = hexToOklch(hex)

    expect(isAchromatic(color)).toBe(true)
  })

  it.each(['#2563eb', '#facc15', '#ff0000'])('%s는 무채색이 아니다', hex => {
    const color = hexToOklch(hex)

    expect(isAchromatic(color)).toBe(false)
  })

  it.each([
    [0.0199, true],
    [0.02, false],
    [0.021, false],
  ])('C가 %s이면 무채색 여부는 %s다', (c, expected) => {
    const color = { l: 0.6, c, h: 200 }

    expect(isAchromatic(color)).toBe(expected)
  })
})
