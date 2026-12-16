import type { TStatus } from '@dsg/core'
import { STATUSES } from '@dsg/core'

import { PriceText } from '@/components/domain/price-text'
import { StatusBadge } from '@/components/domain/status-badge'

import { formatWon } from '../preview.constant'

const STATUS_SAMPLE_LABELS = {
  success: '출금 가능',
  warning: '확인 필요',
  danger: '한도 초과',
  info: '처리 중',
  neutral: '대기 중',
} as const satisfies Record<TStatus, string>

const PRICE_SAMPLES = [1200, -3400, 0] as const

export default function FinanceShowcase() {
  return (
    <div className='flex flex-col gap-3'>
      <ul aria-label='상태 배지' className='flex flex-wrap gap-2'>
        {STATUSES.map(status => (
          <li key={status}>
            <StatusBadge status={status}>{STATUS_SAMPLE_LABELS[status]}</StatusBadge>
          </li>
        ))}
      </ul>
      <ul aria-label='가격 표시' className='flex flex-wrap gap-4 text-sm'>
        {PRICE_SAMPLES.map(value => (
          <li key={value}>
            <PriceText value={value} format={formatWon} />
          </li>
        ))}
      </ul>
    </div>
  )
}
