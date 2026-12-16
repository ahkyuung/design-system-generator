import type { TDesignSystemInput } from '@dsg/core'

export type TE2eInput = Omit<TDesignSystemInput, 'name'>

export const FINANCE_KR_INPUT = { brandColor: '#2563eb', domain: 'finance', priceConvention: 'kr' } as const satisfies TE2eInput

export const FINANCE_GLOBAL_INPUT = { brandColor: '#facc15', domain: 'finance', priceConvention: 'global' } as const satisfies TE2eInput

export const GENERAL_INPUT = { brandColor: '#2563eb', domain: 'general' } as const satisfies TE2eInput

export const FINANCE_GLOBAL_SAME_COLOR_INPUT = { brandColor: '#2563eb', domain: 'finance', priceConvention: 'global' } as const satisfies TE2eInput

export const ACHROMATIC_INPUT = { brandColor: '#808080' } as const satisfies TE2eInput

/** E2E-RPT-03: core 단위 테스트가 이 입력의 primary 보정을 확인함 */
export const ADJUSTING_INPUT = { brandColor: '#ff0000', domain: 'general' } as const satisfies TE2eInput
