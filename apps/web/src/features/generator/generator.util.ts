import type { TCheckStatus } from '@dsg/core'

import { countCheckStatuses } from '@/lib/contrastSummary'

import { GENERATOR_FIELD_NAMES } from './generator.constant'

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

export const formatGenerationStatus = (statuses: readonly TCheckStatus[]): string => {
  const counts = countCheckStatuses(statuses.map(status => ({ status })))
  return `생성 완료: 대비 검사 ${statuses.length}개 중 ${counts.pass}개 통과`
}

export const isGeneratorFieldName = (path: string): path is (typeof GENERATOR_FIELD_NAMES)[number] =>
  (GENERATOR_FIELD_NAMES as readonly string[]).includes(path)
