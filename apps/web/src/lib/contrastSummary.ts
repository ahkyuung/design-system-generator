import type { IContrastCheckResult, TCheckStatus } from '@dsg/core'

export const countCheckStatuses = (checks: readonly Pick<IContrastCheckResult, 'status'>[]): Record<TCheckStatus, number> => {
  const counts: Record<TCheckStatus, number> = { pass: 0, adjusted: 0, warn: 0, fail: 0 }
  for (const check of checks) counts[check.status] += 1
  return counts
}

export const formatReportSummary = (checks: readonly Pick<IContrastCheckResult, 'status'>[]): string => {
  const counts = countCheckStatuses(checks)
  return `${checks.length}개 중 ${counts.pass} 통과, ${counts.adjusted} 보정, ${counts.warn} 경고, ${counts.fail} 실패`
}
