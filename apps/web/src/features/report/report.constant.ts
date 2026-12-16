import type { TCheckStatus, TMode } from '@dsg/core'

export const CHECK_STATUS_LABELS = {
  pass: '통과',
  adjusted: '보정',
  warn: '경고',
  fail: '실패',
} as const satisfies Record<TCheckStatus, string>

export const CHECK_STATUS_ORDER = ['fail', 'warn', 'adjusted', 'pass'] as const satisfies readonly TCheckStatus[]

export const MODE_LABELS = { light: '라이트', dark: '다크' } as const satisfies Record<TMode, string>
