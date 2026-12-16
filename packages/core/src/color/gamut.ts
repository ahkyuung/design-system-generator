import { CHROMA_SEARCH_TOLERANCE, LINEAR_SRGB_GAMUT_MAX, LINEAR_SRGB_GAMUT_MIN, OKLCH_FORMAT_DIGITS } from '../palette.constant'
import type { IOklch, IRgb } from './color.interface'
import { oklchToLinearSrgb, quantizeOklch } from './oklch'

const isChannelInGamut = (value: number) => value >= LINEAR_SRGB_GAMUT_MIN && value <= LINEAR_SRGB_GAMUT_MAX

export const isLinearSrgbInGamut = (rgb: Readonly<IRgb>): boolean => isChannelInGamut(rgb.r) && isChannelInGamut(rgb.g) && isChannelInGamut(rgb.b)

export const isInSrgbGamut = (color: Readonly<IOklch>): boolean => isLinearSrgbInGamut(oklchToLinearSrgb(color))

/** 같은 L·H에서 범위 안의 C가 0부터 한 구간으로 이어진다고 보고 이분 탐색 @see https://bottosson.github.io/posts/gamutclipping/ */
export const clampChromaToSrgbGamut = (color: Readonly<IOklch>): IOklch => {
  if (isInSrgbGamut(color)) {
    return { l: color.l, c: color.c, h: color.h }
  }
  // low는 항상 범위 안, high는 항상 범위 밖. 반복 횟수는 입력 C만으로 정해져 결정적
  let low = 0
  let high = color.c
  while (high - low > CHROMA_SEARCH_TOLERANCE) {
    const middle = (low + high) / 2
    if (isInSrgbGamut({ l: color.l, c: middle, h: color.h })) {
      low = middle
    } else {
      high = middle
    }
  }
  return { l: color.l, c: low, h: color.h }
}

const CHROMA_GRID_UNITS = 10 ** OKLCH_FORMAT_DIGITS.c

/** 반올림이 C를 올려 범위를 넘길 수 있어 양자화 뒤 C를 격자 한 칸씩 내리며 재확인. C가 0이면 항상 범위 안 */
export const quantizeOklchInSrgbGamut = (color: Readonly<IOklch>): IOklch => {
  const quantized = quantizeOklch(clampChromaToSrgbGamut(color))
  for (let units = Math.round(quantized.c * CHROMA_GRID_UNITS); units > 0; units -= 1) {
    const candidate = quantizeOklch({ l: quantized.l, c: units / CHROMA_GRID_UNITS, h: quantized.h })
    if (isInSrgbGamut(candidate)) return candidate
  }
  return quantizeOklch({ l: quantized.l, c: 0, h: quantized.h })
}
