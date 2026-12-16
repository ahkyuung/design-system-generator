// DS007 통과: 포커스 표시를 없애면 focus-visible 대체 표시를 함께 둠
import { cn } from '@/lib/utils'

export function Field({ className }: { className?: string }) {
  return (
    <div>
      <input className='outline-none focus-visible:ring-2 focus-visible:ring-ring' />
      <button className={cn('focus:outline-none', 'focus-visible:outline-2 focus-visible:outline-ring', className)}>확인</button>
      <a className='focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'>링크</a>
      <input className='outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background' />
    </div>
  )
}
