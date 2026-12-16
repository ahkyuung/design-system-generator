/** PAL-02. 출력 순서도 이 배열 순서 */
export const PALETTE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const
export type TPaletteStep = (typeof PALETTE_STEPS)[number]

/** PAL-02 */
export const STEP_LIGHTNESS = {
  50: 0.97,
  100: 0.935,
  200: 0.875,
  300: 0.795,
  400: 0.705,
  500: 0.62,
  600: 0.54,
  700: 0.46,
  800: 0.38,
  900: 0.3,
  950: 0.22,
} as const satisfies Record<TPaletteStep, number>

/** PAL-03: 단계 채도 = 기준 채도 × 계수 */
export const STEP_CHROMA_FACTOR = {
  50: 0.12,
  100: 0.22,
  200: 0.4,
  300: 0.62,
  400: 0.85,
  500: 1,
  600: 1,
  700: 0.9,
  800: 0.75,
  900: 0.6,
  950: 0.45,
} as const satisfies Record<TPaletteStep, number>

/** PAL-03 */
export const NEUTRAL_CHROMA = 0.012

/** PAL-03 */
export const DOMAIN_PALETTE_CHROMA = 0.2

/** SEM-02. 출력 순서도 이 배열 순서 */
export const DOMAIN_PALETTE_NAMES = ['red', 'amber', 'green', 'blue'] as const
export type TDomainPaletteName = (typeof DOMAIN_PALETTE_NAMES)[number]

/** SEM-02 */
export const DOMAIN_PALETTE_HUES = {
  red: 25,
  amber: 75,
  green: 150,
  blue: 255,
} as const satisfies Record<TDomainPaletteName, number>

/** PAL-04 */
export const LINEAR_SRGB_GAMUT_MIN = -0.0001
export const LINEAR_SRGB_GAMUT_MAX = 1.0001

/** PAL-04 */
export const CHROMA_SEARCH_TOLERANCE = 0.0005

/** PAL-05 */
export const ACHROMATIC_CHROMA_THRESHOLD = 0.02

/** PAL-01 */
export const OKLCH_FORMAT_DIGITS = { l: 3, c: 3, h: 1 } as const
