// DS001 통과: 토큰 유틸리티와 허용 색(white, black, transparent, current, inherit)만 사용
// 주석 안의 클래스는 검사 대상 아님: className="bg-blue-500 text-gray-700"
import { cn } from '@/lib/utils'

export function Card({ isActive }: { isActive: boolean }) {
  return (
    <div className='bg-card text-card-foreground border border-border rounded-lg p-4'>
      {/* <span className='bg-red-500'>주석 처리된 JSX</span> */}
      <p className='text-sm text-muted-foreground hover:text-foreground dark:text-foreground md:text-base'>설명</p>
      <span className={cn('bg-primary/90 text-primary-foreground', isActive && 'ring-2 ring-ring ring-offset-2 ring-offset-background')}>배지</span>
      <span className='bg-white text-black bg-transparent fill-current text-inherit shadow-sm divide-y divide-border'>허용 색</span>
      <a className='bg-linear-to-r from-primary via-accent to-secondary from-10% bg-cover bg-center text-sm/6 border-t-2 border-x'>그라디언트</a>
      <p className='text-shadow-lg text-shadow-primary/50'>See https://example.com, src/* files</p>
    </div>
  )
}
