import type { ReactNode } from 'react'

import GeneratorFormProvider from '@/features/generator/components/GeneratorFormProvider'
import GeneratorPanel from '@/features/generator/components/GeneratorPanel'

interface IGeneratorLayoutProps {
  children: ReactNode
}

export default function GeneratorLayout({ children }: IGeneratorLayoutProps) {
  return (
    <GeneratorFormProvider>
      <div className='mx-auto flex min-h-screen max-w-screen-2xl flex-col gap-6 px-4 py-6 sm:px-6'>
        <header className='border-b border-border pb-4'>
          <h1 className='text-2xl font-semibold'>design-system-generator</h1>
          <p className='text-sm text-muted-foreground'>브랜드 색 하나로 AI 코딩 에이전트가 따라 만들 수 있는 디자인 시스템 묶음을 만든다</p>
        </header>
        <div className='grid gap-6 lg:grid-cols-3'>
          <aside aria-label='생성기 입력' className='lg:col-span-1'>
            <GeneratorPanel />
          </aside>
          <main className='min-w-0 lg:col-span-2'>{children}</main>
        </div>
      </div>
    </GeneratorFormProvider>
  )
}
