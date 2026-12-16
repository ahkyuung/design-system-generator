import { describe, expect, it } from 'vitest'

import { countCheckStatuses } from './contrastSummary'

describe('countCheckStatuses (CON-04, WEB-05)', () => {
  it('등급마다 개수를 세고, 없는 등급은 0이다', () => {
    const checks = [{ status: 'pass' }, { status: 'warn' }, { status: 'pass' }, { status: 'adjusted' }] as const

    const counts = countCheckStatuses(checks)

    expect(counts).toEqual({ pass: 2, adjusted: 1, warn: 1, fail: 0 })
  })
})
