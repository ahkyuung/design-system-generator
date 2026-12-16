import type { IContrastCheckResult, TCheckStatus } from '@dsg/core'

export const CHECK_STATUS_TEXT = { pass: '통과', adjusted: '보정', warn: '경고', fail: '실패' } as const satisfies Record<TCheckStatus, string>

const REPORT_ORDER = ['fail', 'warn', 'adjusted', 'pass'] as const satisfies readonly TCheckStatus[]

export const toReportOrder = (checks: readonly IContrastCheckResult[]): IContrastCheckResult[] =>
  REPORT_ORDER.flatMap(status => checks.filter(check => check.status === status))

export const toReportSummary = (checks: readonly IContrastCheckResult[]): string => {
  const count = (status: TCheckStatus) => checks.filter(check => check.status === status).length
  return `${checks.length}개 중 ${count('pass')} 통과, ${count('adjusted')} 보정, ${count('warn')} 경고, ${count('fail')} 실패`
}
