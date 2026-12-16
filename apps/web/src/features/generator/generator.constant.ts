import type { TDomain, TPriceConvention, TRadius } from '@dsg/core'
import { DOMAINS, PRICE_CONVENTIONS, RADII } from '@dsg/core'

import type { IChoiceOption, TGeneratorFormValues } from './generator.interface'

export const GENERATOR_DEFAULT_VALUES = {
  brandColor: '#2563eb',
  name: 'my-design-system',
  domain: 'finance',
  priceConvention: 'kr',
  radius: 'md',
} as const satisfies TGeneratorFormValues

export const DOMAIN_LABELS = { general: '일반', finance: '금융' } as const satisfies Record<TDomain, string>
export const PRICE_CONVENTION_LABELS = { kr: '한국', global: '글로벌' } as const satisfies Record<TPriceConvention, string>
export const RADIUS_LABELS = { none: '없음', sm: '작게', md: '보통', lg: '크게' } as const satisfies Record<TRadius, string>

export const DOMAIN_OPTIONS: readonly IChoiceOption<TDomain>[] = DOMAINS.map(value => ({ value, label: DOMAIN_LABELS[value] }))
export const PRICE_CONVENTION_OPTIONS: readonly IChoiceOption<TPriceConvention>[] = PRICE_CONVENTIONS.map(value => ({
  value,
  label: PRICE_CONVENTION_LABELS[value],
}))
export const RADIUS_OPTIONS: readonly IChoiceOption<TRadius>[] = RADII.map(value => ({ value, label: RADIUS_LABELS[value] }))

export const GENERATOR_FIELD_NAMES = [
  'brandColor',
  'name',
  'domain',
  'priceConvention',
  'radius',
] as const satisfies readonly (keyof TGeneratorFormValues)[]
