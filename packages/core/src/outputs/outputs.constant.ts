import type { TPriceConvention } from '../input'

/** OUT-02 */
export const GENERATOR_NAME = 'design-system-generator'

/** INPUT-03 */
export const PRICE_CONVENTION_DESCRIPTIONS = {
  kr: '상승은 빨강, 하락은 파랑',
  global: '상승은 초록, 하락은 빨강',
} as const satisfies Record<TPriceConvention, string>
