// DS006 통과: 도메인 토큰 대신 도메인 컴포넌트 사용
import { PriceText } from '@/components/domain/price-text'
import { StatusBadge } from '@/components/domain/status-badge'

export function Row() {
  return (
    <div className='flex items-center gap-2'>
      <PriceText value={-1200} />
      <StatusBadge status='success'>출금 가능</StatusBadge>
    </div>
  )
}
