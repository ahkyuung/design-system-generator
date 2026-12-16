// DS007 실패: 포커스 표시를 없애고 대체 표시 없음
import { cn } from '@/lib/utils'

export function Field({ className }: { className?: string }) {
  return (
    <div>
      <input className='outline-none' />
      <input className='outline-none focus-visible:ring-0 focus-visible:ring-offset-2' />
      <button className={cn('focus:outline-none focus:ring-2', className)}>확인</button>
    </div>
  )
}
