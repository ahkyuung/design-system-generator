import type { IOklch } from './color.interface'
import { oklchToLinearSrgb } from './oklch'

// CON-01: WCAG 2.x 상대 휘도의 채널 가중치. https://www.w3.org/TR/WCAG22/#dfn-relative-luminance
const LUMINANCE_WEIGHT_R = 0.2126
const LUMINANCE_WEIGHT_G = 0.7152
const LUMINANCE_WEIGHT_B = 0.0722
/** CON-01: 대비비 공식에서 두 휘도에 더하는 값. https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio */
const CONTRAST_LUMINANCE_OFFSET = 0.05

// PAL-04 판정은 범위 끝에 ±0.0001 여유를 두므로 범위 안의 색도 채널이 0~1을 조금 넘을 수 있음
const clampChannel = (value: number) => Math.min(1, Math.max(0, value))

/** OKLCH에서 바로 선형 sRGB를 얻으므로 WCAG 정의의 감마 단계 생략. 0.04045 경계로 선형화한 값과 같음 */
export const getRelativeLuminance = (color: Readonly<IOklch>): number => {
  const linear = oklchToLinearSrgb(color)
  return LUMINANCE_WEIGHT_R * clampChannel(linear.r) + LUMINANCE_WEIGHT_G * clampChannel(linear.g) + LUMINANCE_WEIGHT_B * clampChannel(linear.b)
}

export const getContrastRatio = (foreground: Readonly<IOklch>, background: Readonly<IOklch>): number => {
  const foregroundLuminance = getRelativeLuminance(foreground)
  const backgroundLuminance = getRelativeLuminance(background)
  const lighter = Math.max(foregroundLuminance, backgroundLuminance)
  const darker = Math.min(foregroundLuminance, backgroundLuminance)
  return (lighter + CONTRAST_LUMINANCE_OFFSET) / (darker + CONTRAST_LUMINANCE_OFFSET)
}
