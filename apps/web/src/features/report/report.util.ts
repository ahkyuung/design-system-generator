import type { IContrastCheckResult } from '@dsg/core'

import { CHECK_STATUS_ORDER } from './report.constant'

export const sortChecks = <TCheck extends Pick<IContrastCheckResult, 'status'>>(checks: readonly TCheck[]): TCheck[] =>
  checks
    .map((check, index) => ({ check, index }))
    .sort((a, b) => CHECK_STATUS_ORDER.indexOf(a.check.status) - CHECK_STATUS_ORDER.indexOf(b.check.status) || a.index - b.index)
    .map(({ check }) => check)

export const formatRatio = (ratio: number): string => ratio.toFixed(2)

export const formatAdjustment = (check: Pick<IContrastCheckResult, 'adjustedToken' | 'from' | 'to'>): string | null => {
  if (check.adjustedToken === undefined || check.from === undefined || check.to === undefined) return null
  return `${check.adjustedToken}: ${check.from} → ${check.to}`
}
