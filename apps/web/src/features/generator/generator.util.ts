import type { INormalizedInput, TCheckStatus, TDesignSystemInput } from '@dsg/core'

import { formatReportSummary } from '@/lib/contrastSummary'

import { GENERATOR_DEFAULT_VALUES, GENERATOR_FIELD_NAMES } from './generator.constant'
import type { TGeneratorFormValues } from './generator.interface'

const HEX_DIGITS_6 = /^#[0-9a-f]{6}$/i
const HEX_DIGITS_3 = /^#[0-9a-f]{3}$/i

export const toHexInputValue = (text: string): string => {
  const trimmed = text.trim()
  if (trimmed === '') return trimmed
  return trimmed.startsWith('#') ? trimmed : `#${trimmed}`
}

export const toColorPickerValue = (value: string): string | null => {
  if (HEX_DIGITS_6.test(value)) return value.toLowerCase()
  if (HEX_DIGITS_3.test(value)) {
    const [, r = '', g = '', b = ''] = value.toLowerCase()
    return `#${r}${r}${g}${g}${b}${b}`
  }
  return null
}

export const formatGenerationStatus = (statuses: readonly TCheckStatus[]): string =>
  `생성 완료: 대비 검사 ${formatReportSummary(statuses.map(status => ({ status })))}`

export const toFormValues = (input: Readonly<INormalizedInput>): TGeneratorFormValues => ({ ...GENERATOR_DEFAULT_VALUES, ...input })

export const toCreateRequestBody = (values: Readonly<TGeneratorFormValues>): TDesignSystemInput => {
  if (values.domain !== 'general') return { ...values }
  const { priceConvention: _hidden, ...rest } = values
  return rest
}

export const isGeneratorFieldName = (path: string): path is (typeof GENERATOR_FIELD_NAMES)[number] =>
  (GENERATOR_FIELD_NAMES as readonly string[]).includes(path)
