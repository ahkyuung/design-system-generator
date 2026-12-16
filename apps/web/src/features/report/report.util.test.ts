import type { TCheckStatus } from '@dsg/core'
import { generate } from '@dsg/core'

import { describe, expect, it } from 'vitest'

import { formatAdjustment, formatRatio, formatReportSummary, sortChecks } from './report.util'

const withStatus = (status: TCheckStatus, id: number) => ({ status, id })

describe('sortChecks (WEB-05)', () => {
  it('실패 → 경고 → 보정 → 통과 순서로 정렬하고, 같은 등급은 원래 순서를 지킨다', () => {
    const checks = [
      withStatus('pass', 1),
      withStatus('adjusted', 2),
      withStatus('fail', 3),
      withStatus('warn', 4),
      withStatus('pass', 5),
      withStatus('fail', 6),
    ]

    const sorted = sortChecks(checks)

    expect(sorted.map(check => check.id)).toEqual([3, 6, 4, 2, 1, 5])
  })

  it('입력 배열을 바꾸지 않는다', () => {
    const checks = [withStatus('pass', 1), withStatus('fail', 2)]

    sortChecks(checks)

    expect(checks.map(check => check.id)).toEqual([1, 2])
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

describe('formatRatio, formatAdjustment (WEB-05)', () => {
  it('대비비를 소수 둘째 자리 글자로 쓴다', () => {
    expect(formatRatio(4.5)).toBe('4.50')
  })

  it('보정이 있으면 "토큰: from → to", 없으면 null이다', () => {
    const adjusted = formatAdjustment({ adjustedToken: 'primary', from: 'oklch(0.6 0 0)', to: 'oklch(0.61 0 0)' })
    const notAdjusted = formatAdjustment({})

    expect(adjusted).toBe('primary: oklch(0.6 0 0) → oklch(0.61 0 0)')
    expect(notAdjusted).toBeNull()
  })
})
