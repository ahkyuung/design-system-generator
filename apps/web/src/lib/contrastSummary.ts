import type { IContrastCheckResult, TCheckStatus } from '@dsg/core'

export const countCheckStatuses = (checks: readonly Pick<IContrastCheckResult, 'status'>[]): Record<TCheckStatus, number> => {
  const counts: Record<TCheckStatus, number> = { pass: 0, adjusted: 0, warn: 0, fail: 0 }
  for (const check of checks) counts[check.status] += 1
  return counts
}
