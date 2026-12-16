import type { CSSProperties, ReactNode } from 'react'

import type { TMode } from '@dsg/core'

import { cn } from '@/lib/utils'

import type { TCssVariables } from '../preview.util'

interface IPreviewSurfaceProps {
  mode: TMode
  variables: TCssVariables
  children: ReactNode
}

const MODE_TITLES = { light: '라이트 미리보기', dark: '다크 미리보기' } as const satisfies Record<TMode, string>

export default function PreviewSurface({ mode, variables, children }: IPreviewSurfaceProps) {
  const titleId = `preview-${mode}-title`
  // React CSSProperties에 사용자 정의 속성(--*) 타입 없음
  const style = variables as CSSProperties

  return (
    <section
      aria-labelledby={titleId}
      className={cn('flex min-w-0 flex-col gap-4 rounded-lg border border-border bg-background p-4 text-foreground', mode === 'dark' && 'dark')}
      style={style}
    >
      <h3 id={titleId} className='text-lg font-medium'>
        {MODE_TITLES[mode]}
      </h3>
      {children}
    </section>
  )
}
