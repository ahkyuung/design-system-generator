import { z } from 'zod'

/** INPUT-03 */
export const DOMAINS = ['general', 'finance'] as const
export type TDomain = (typeof DOMAINS)[number]

/** INPUT-03 */
export const PRICE_CONVENTIONS = ['kr', 'global'] as const
export type TPriceConvention = (typeof PRICE_CONVENTIONS)[number]

/** INPUT-04 */
export const RADII = ['none', 'sm', 'md', 'lg'] as const
export type TRadius = (typeof RADII)[number]

/** INPUT-04 */
export const RADIUS_VALUES = {
  none: '0rem',
  sm: '0.25rem',
  md: '0.5rem',
  lg: '0.75rem',
} as const satisfies Record<TRadius, string>

/** INPUT-03 */
const DEFAULT_DOMAIN: TDomain = 'general'
/** INPUT-03 */
export const DEFAULT_PRICE_CONVENTION: TPriceConvention = 'kr'
/** INPUT-04 */
const DEFAULT_RADIUS: TRadius = 'md'

/** INPUT-01 */
const HEX_COLOR_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/
const BRAND_COLOR_ERROR_MESSAGE = 'brandColor는 #RRGGBB 또는 #RGB 형식이어야 합니다'

/** INPUT-02. 하이픈 연속과 끝 하이픈은 앞쪽 부정 전방 탐색으로 거부 */
const NAME_PATTERN = /^(?!.*--)(?!.*-$)[a-z][a-z0-9-]{1,31}$/
const NAME_ERROR_MESSAGE = 'name은 소문자로 시작하는 2~32자의 소문자·숫자·하이픈이어야 합니다'

export const designSystemInputSchema = z.strictObject({
  brandColor: z.string({ error: BRAND_COLOR_ERROR_MESSAGE }).regex(HEX_COLOR_PATTERN, BRAND_COLOR_ERROR_MESSAGE),
  name: z.string({ error: NAME_ERROR_MESSAGE }).regex(NAME_PATTERN, NAME_ERROR_MESSAGE),
  domain: z.enum(DOMAINS).default(DEFAULT_DOMAIN),
  priceConvention: z.enum(PRICE_CONVENTIONS).optional(),
  radius: z.enum(RADII).default(DEFAULT_RADIUS),
})

export type TDesignSystemInput = z.input<typeof designSystemInputSchema>

export interface INormalizedInput {
  brandColor: string
  name: string
  domain: TDomain
  priceConvention?: TPriceConvention
  radius: TRadius
}

const toLongHex = (hex: string): string => {
  const digits = hex.slice(1).toLowerCase()
  const longDigits = digits.length === 3 ? [...digits].map(digit => digit + digit).join('') : digits
  return `#${longDigits}`
}

/** 의미 없는 필드가 ID를 바꾸지 않게 `general`이면 `priceConvention` 제거 (P-02) */
export const normalizeInput = (input: unknown): INormalizedInput => {
  const parsed = designSystemInputSchema.parse(input)
  const brandColor = toLongHex(parsed.brandColor)
  if (parsed.domain === 'finance') {
    return {
      brandColor,
      name: parsed.name,
      domain: parsed.domain,
      priceConvention: parsed.priceConvention ?? DEFAULT_PRICE_CONVENTION,
      radius: parsed.radius,
    }
  }
  return { brandColor, name: parsed.name, domain: parsed.domain, radius: parsed.radius }
}
