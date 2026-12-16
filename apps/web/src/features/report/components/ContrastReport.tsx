import type { IContrastReport, TCheckStatus } from '@dsg/core'

import type { LucideIcon } from 'lucide-react'
import { CircleCheck, CircleX, TriangleAlert, Wrench } from 'lucide-react'

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatReportSummary } from '@/lib/contrastSummary'

import { CHECK_STATUS_LABELS, MODE_LABELS } from '../report.constant'
import { formatAdjustment, formatRatio, sortChecks } from '../report.util'

interface IContrastReportProps {
  report: IContrastReport
}

const CHECK_STATUS_ICONS = {
  pass: CircleCheck,
  adjusted: Wrench,
  warn: TriangleAlert,
  fail: CircleX,
} as const satisfies Record<TCheckStatus, LucideIcon>

const TABLE_HEADINGS = ['글자 토큰', '배경 토큰', '모드', '대비비', '기준', '결과', '보정 내용'] as const

export default function ContrastReport({ report }: IContrastReportProps) {
  const sortedChecks = sortChecks(report.checks)

  return (
    <section
      id='report'
      aria-labelledby='report-title'
      tabIndex={-1}
      className='flex flex-col gap-4 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50'
    >
      <h2 id='report-title' className='text-xl font-semibold'>
        대비 리포트
      </h2>
      <p className='text-sm'>{formatReportSummary(report.checks)}</p>
      <Table aria-label='대비 리포트'>
        <TableHeader>
          <TableRow>
            {TABLE_HEADINGS.map(heading => (
              <TableHead key={heading} scope='col'>
                {heading}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {sortedChecks.map(check => {
            const Icon = CHECK_STATUS_ICONS[check.status]
            const adjustment = formatAdjustment(check)
            return (
              <TableRow key={`${check.foreground}/${check.background}/${check.mode}`}>
                <TableCell className='font-mono'>{check.foreground}</TableCell>
                <TableCell className='font-mono'>{check.background}</TableCell>
                <TableCell>{MODE_LABELS[check.mode]}</TableCell>
                <TableCell className='tabular-nums'>{formatRatio(check.ratio)}</TableCell>
                <TableCell className='tabular-nums'>{formatRatio(check.required)}</TableCell>
                <TableCell>
                  <span className='inline-flex items-center gap-1'>
                    <Icon aria-hidden='true' className='size-4' />
                    {CHECK_STATUS_LABELS[check.status]}
                  </span>
                </TableCell>
                <TableCell className='min-w-48 font-mono text-xs whitespace-normal'>{adjustment ?? '—'}</TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </section>
  )
}
