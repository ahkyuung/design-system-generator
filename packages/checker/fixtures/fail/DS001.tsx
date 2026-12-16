// DS001 실패: Tailwind 기본 팔레트 색. 변형 접두사가 붙어도 잡음
import { cn } from '@/lib/utils'
import { cva } from 'class-variance-authority'

const buttonVariants = cva('inline-flex bg-blue-500', {
  variants: { tone: { danger: 'text-red-600' } },
})

export function Panel({ isActive }: { isActive: boolean }) {
  return (
    <div className='bg-blue-500 text-gray-700 border-red-200'>
      <span className='hover:bg-sky-600 dark:text-zinc-100 md:border-slate-300 dark:hover:bg-indigo-700 !bg-rose-500'>변형 접두사</span>
      <span className={cn('p-2', isActive ? 'bg-emerald-500' : 'bg-stone-100')}>조건부</span>
      <span className={`p-2 ${isActive ? 'text-amber-500' : ''} ring-violet-400`}>템플릿</span>
      <button className={buttonVariants({ tone: 'danger' })}>버튼</button>
      <p>Include src/* files, see https://example.com</p>
      <b className='text-shadow-red-500'>JSX 글자의 /*와 // 뒤</b>
    </div>
  )
}
