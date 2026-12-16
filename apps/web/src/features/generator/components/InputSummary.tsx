import type { ReactNode } from 'react'

import type { INormalizedInput } from '@dsg/core'

import { ColorSwatch } from '@/components/color-swatch'

import { DOMAIN_LABELS, PRICE_CONVENTION_LABELS, RADIUS_LABELS } from '../generator.constant'

interface IInputSummaryProps {
  input: INormalizedInput
  generatorLabel: string
}

export default function InputSummary({ input, generatorLabel }: IInputSummaryProps) {
  const priceConvention = input.domain === 'finance' && input.priceConvention !== undefined ? PRICE_CONVENTION_LABELS[input.priceConvention] : null

  return (
    <section
      id='summary'
      aria-labelledby='summary-title'
      tabIndex={-1}
      className='flex flex-col gap-3 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50'
    >
      <h2 id='summary-title' className='text-xl font-semibold'>
        입력 요약
      </h2>
      <dl className='grid gap-2 text-sm sm:grid-cols-2'>
        <SummaryItem term='브랜드 색'>
          <span className='inline-flex items-center gap-2'>
            <ColorSwatch color={input.brandColor} className='size-5 rounded-sm' />
            <span className='font-mono'>{input.brandColor}</span>
          </span>
        </SummaryItem>
        <SummaryItem term='이름'>
          <span className='font-mono'>{input.name}</span>
        </SummaryItem>
        <SummaryItem term='도메인'>{DOMAIN_LABELS[input.domain]}</SummaryItem>
        {priceConvention === null ? null : <SummaryItem term='가격 관례'>{priceConvention}</SummaryItem>}
        <SummaryItem term='둥글기'>{RADIUS_LABELS[input.radius]}</SummaryItem>
        <SummaryItem term='생성기 버전'>
          <span className='font-mono'>{generatorLabel}</span>
        </SummaryItem>
      </dl>
    </section>
  )
}

interface ISummaryItemProps {
  term: string
  children: ReactNode
}

function SummaryItem({ term, children }: ISummaryItemProps) {
  return (
    <div className='flex min-w-0 items-center gap-3'>
      <dt className='w-24 shrink-0 text-muted-foreground'>{term}</dt>
      <dd className='min-w-0 break-all'>{children}</dd>
    </div>
  )
}
