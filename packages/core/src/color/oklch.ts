import { ACHROMATIC_CHROMA_THRESHOLD, OKLCH_FORMAT_DIGITS } from '../palette.constant'
import type { IOklab, IOklch, IRgb } from './color.interface'

const HEX_PATTERN = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i
const CHANNEL_MAX = 255
const DEGREES_PER_TURN = 360
const DEGREES_PER_RADIAN = 180 / Math.PI

// sRGB 전달 함수의 상수. https://www.w3.org/TR/css-color-4/#color-conversion-code
const SRGB_LINEAR_THRESHOLD = 0.04045
const LINEAR_SRGB_THRESHOLD = 0.0031308
const SRGB_LINEAR_SLOPE = 12.92
const SRGB_GAMMA = 2.4
const SRGB_OFFSET = 0.055
const SRGB_SCALE = 1.055

export const hexToRgb = (hex: string): IRgb => {
  if (!HEX_PATTERN.test(hex)) {
    throw new Error(`hex 색 형식이 아닙니다: ${hex}`)
  }
  const digits = hex.length === 4 ? [...hex.slice(1)].map(digit => digit + digit).join('') : hex.slice(1)
  const toChannel = (start: number) => Number.parseInt(digits.slice(start, start + 2), 16) / CHANNEL_MAX
  return { r: toChannel(0), g: toChannel(2), b: toChannel(4) }
}

/** PAL-04 판정의 ±0.0001 여유로 채널이 0~1을 조금 넘칠 수 있어 잘라 냄 */
export const rgbToHex = (rgb: Readonly<IRgb>): string => {
  const toHexDigits = (channel: number) => {
    const clamped = Math.min(1, Math.max(0, channel))
    return Math.round(clamped * CHANNEL_MAX)
      .toString(16)
      .padStart(2, '0')
  }
  return `#${toHexDigits(rgb.r)}${toHexDigits(rgb.g)}${toHexDigits(rgb.b)}`
}

/** @see https://www.w3.org/TR/css-color-4/#color-conversion-code (`lin_sRGB`) */
export const srgbToLinear = (value: number): number => {
  const sign = value < 0 ? -1 : 1
  const magnitude = Math.abs(value)
  if (magnitude <= SRGB_LINEAR_THRESHOLD) {
    return value / SRGB_LINEAR_SLOPE
  }
  return sign * ((magnitude + SRGB_OFFSET) / SRGB_SCALE) ** SRGB_GAMMA
}

/** @see https://www.w3.org/TR/css-color-4/#color-conversion-code (`gam_sRGB`) */
export const linearToSrgb = (value: number): number => {
  const sign = value < 0 ? -1 : 1
  const magnitude = Math.abs(value)
  if (magnitude <= LINEAR_SRGB_THRESHOLD) {
    return value * SRGB_LINEAR_SLOPE
  }
  return sign * (SRGB_SCALE * magnitude ** (1 / SRGB_GAMMA) - SRGB_OFFSET)
}

/** @see https://bottosson.github.io/posts/oklab/ (`linear_srgb_to_oklab`) */
export const linearSrgbToOklab = (rgb: Readonly<IRgb>): IOklab => {
  const l = Math.cbrt(0.4122214708 * rgb.r + 0.5363325363 * rgb.g + 0.0514459929 * rgb.b)
  const m = Math.cbrt(0.2119034982 * rgb.r + 0.6806995451 * rgb.g + 0.1073969566 * rgb.b)
  const s = Math.cbrt(0.0883024619 * rgb.r + 0.2817188376 * rgb.g + 0.6299787005 * rgb.b)
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  }
}

/** @see https://bottosson.github.io/posts/oklab/ (`oklab_to_linear_srgb`) */
export const oklabToLinearSrgb = (lab: Readonly<IOklab>): IRgb => {
  const l = (lab.l + 0.3963377774 * lab.a + 0.2158037573 * lab.b) ** 3
  const m = (lab.l - 0.1055613458 * lab.a - 0.0638541728 * lab.b) ** 3
  const s = (lab.l - 0.0894841775 * lab.a - 1.291485548 * lab.b) ** 3
  return {
    r: 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    g: -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    b: -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  }
}

const normalizeHue = (hue: number): number => {
  const folded = ((hue % DEGREES_PER_TURN) + DEGREES_PER_TURN) % DEGREES_PER_TURN
  // 아주 작은 음수는 더하는 과정에서 360이 될 수 있음
  return folded >= DEGREES_PER_TURN ? 0 : folded
}

/** @see https://bottosson.github.io/posts/oklab/ (극좌표 형태 LCh) */
export const oklabToOklch = (lab: Readonly<IOklab>): IOklch => ({
  l: lab.l,
  c: Math.hypot(lab.a, lab.b),
  h: normalizeHue(Math.atan2(lab.b, lab.a) * DEGREES_PER_RADIAN),
})

/** @see https://bottosson.github.io/posts/oklab/ (극좌표 형태 LCh) */
export const oklchToOklab = (color: Readonly<IOklch>): IOklab => {
  const hueRadians = color.h / DEGREES_PER_RADIAN
  return { l: color.l, a: color.c * Math.cos(hueRadians), b: color.c * Math.sin(hueRadians) }
}

export const oklchToLinearSrgb = (color: Readonly<IOklch>): IRgb => oklabToLinearSrgb(oklchToOklab(color))

export const hexToOklch = (hex: string): IOklch => {
  const rgb = hexToRgb(hex)
  const linear = { r: srgbToLinear(rgb.r), g: srgbToLinear(rgb.g), b: srgbToLinear(rgb.b) }
  return oklabToOklch(linearSrgbToOklab(linear))
}

export const oklchToHex = (color: Readonly<IOklch>): string => {
  const linear = oklchToLinearSrgb(color)
  return rgbToHex({ r: linearToSrgb(linear.r), g: linearToSrgb(linear.g), b: linearToSrgb(linear.b) })
}

/** `toFixed`는 ECMAScript가 결과를 정의해 플랫폼마다 같음 */
const roundForOutput = (value: number, digits: number): number => {
  const rounded = Number(value.toFixed(digits))
  return rounded === 0 ? 0 : rounded
}

export const quantizeOklch = (color: Readonly<IOklch>): IOklch => {
  const l = roundForOutput(color.l, OKLCH_FORMAT_DIGITS.l)
  const c = roundForOutput(color.c, OKLCH_FORMAT_DIGITS.c)
  const roundedHue = roundForOutput(normalizeHue(color.h), OKLCH_FORMAT_DIGITS.h)
  // 채도가 없으면 색상각은 무의미. 반올림으로 360이 된 값은 0과 같은 각
  const h = c === 0 || roundedHue === DEGREES_PER_TURN ? 0 : roundedHue
  return { l, c, h }
}

export const formatOklch = (color: Readonly<IOklch>): string => {
  const { l, c, h } = quantizeOklch(color)
  return `oklch(${l} ${c} ${h})`
}

export const isAchromatic = (color: Readonly<IOklch>): boolean => color.c < ACHROMATIC_CHROMA_THRESHOLD
