import type { INormalizedInput, TDomain, TPriceConvention, TRadius } from '@dsg/core'

export const DOMAIN_LABELS = { general: '일반', finance: '금융' } as const satisfies Record<TDomain, string>
export const PRICE_CONVENTION_LABELS = { kr: '한국', global: '글로벌' } as const satisfies Record<TPriceConvention, string>
export const RADIUS_LABELS = { none: '없음', sm: '작게', md: '보통', lg: '크게' } as const satisfies Record<TRadius, string>

export const toInputSummaryTerms = (input: INormalizedInput): string[] =>
  input.priceConvention === undefined
    ? ['브랜드 색', '이름', '도메인', '둥글기', '생성기 버전']
    : ['브랜드 색', '이름', '도메인', '가격 관례', '둥글기', '생성기 버전']

export const toInputSummaryValues = (input: INormalizedInput, generatorLabel: string): string[] => [
  input.brandColor,
  input.name,
  DOMAIN_LABELS[input.domain],
  ...(input.priceConvention === undefined ? [] : [PRICE_CONVENTION_LABELS[input.priceConvention]]),
  RADIUS_LABELS[input.radius],
  generatorLabel,
]
