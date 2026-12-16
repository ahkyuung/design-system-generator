import type { CSSProperties } from 'react'

import type { TPaletteSet } from '@dsg/core'

import { toPaletteViews } from '../preview.util'

interface IPaletteSectionProps {
  palettes: TPaletteSet
}

export default function PaletteSection({ palettes }: IPaletteSectionProps) {
  const views = toPaletteViews(palettes)

  return (
    <section
      id='palette'
      aria-labelledby='palette-title'
      tabIndex={-1}
      className='flex flex-col gap-4 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50'
    >
      <h2 id='palette-title' className='text-xl font-semibold'>
        팔레트
      </h2>
      {views.map(view => (
        <div key={view.name} className='flex flex-col gap-2'>
          <h3 id={`palette-${view.name}-title`} className='font-mono text-lg font-medium'>
            {view.name}
          </h3>
          <ul aria-labelledby={`palette-${view.name}-title`} className='grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6'>
            {view.swatches.map(swatch => (
              <li key={swatch.step} data-testid={`palette-${view.name}-${swatch.step}`} className='flex min-w-0 flex-col gap-1'>
                {/* 팔레트 단계는 토큰이 아니어서 CSS 변수 하나로 색을 주입함(DS004 경고 1건) */}
                <span
                  aria-hidden='true'
                  className='block h-10 rounded-md border border-border bg-(--swatch)'
                  style={{ '--swatch': swatch.oklch } as CSSProperties}
                />
                <span className='font-mono text-sm'>{swatch.step}</span>
                <span className='font-mono text-xs wrap-break-word text-muted-foreground'>{swatch.oklch}</span>
                <span className='font-mono text-xs text-muted-foreground'>{swatch.hex}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}
