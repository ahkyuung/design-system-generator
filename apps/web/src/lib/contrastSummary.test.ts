import type { TCheckStatus } from '@dsg/core'
import { generate } from '@dsg/core'

import { describe, expect, it } from 'vitest'

import { countCheckStatuses, formatReportSummary } from './contrastSummary'

describe('countCheckStatuses (CON-04, WEB-05)', () => {
  it('등급마다 개수를 세고, 없는 등급은 0이다', () => {
    const checks = [{ status: 'pass' }, { status: 'warn' }, { status: 'pass' }, { status: 'adjusted' }] as const

    const counts = countCheckStatuses(checks)

    expect(counts).toEqual({ pass: 2, adjusted: 1, warn: 1, fail: 0 })
  })
})

describe('formatReportSummary (WEB-05)', () => {
  it('스펙 형식 "N개 중 A 통과, B 보정, C 경고, D 실패"로 센다', () => {
    const checks = [...Array(35).fill({ status: 'pass' }), ...Array(2).fill({ status: 'adjusted' }), { status: 'warn' }] as { status: TCheckStatus }[]

    const summary = formatReportSummary(checks)

    expect(summary).toBe('38개 중 35 통과, 2 보정, 1 경고, 0 실패')
  })

  it('실제 생성 리포트의 숫자 합이 검사 수와 같다', () => {
    const { report } = generate({ brandColor: '#2563eb', name: 'acme-bank', domain: 'finance' })

    const summary = formatReportSummary(report.checks)

    const numbers = [...summary.matchAll(/\d+/g)].map(match => Number(match[0]))
    expect(numbers[0]).toBe(report.checks.length)
    expect(numbers.slice(1).reduce((sum, count) => sum + count, 0)).toBe(report.checks.length)
  })
})
