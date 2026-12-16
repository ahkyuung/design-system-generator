import type { INormalizedInput, ITokenSet } from '@dsg/core'
import { MODES } from '@dsg/core'

import { toPreviewCssVariables } from '../preview.util'
import FinanceShowcase from './FinanceShowcase'
import PreviewShowcase from './PreviewShowcase'
import PreviewSurface from './PreviewSurface'
import WithdrawalExample from './WithdrawalExample'

interface IPreviewSectionProps {
  input: INormalizedInput
  tokens: ITokenSet
}

export default function PreviewSection({ input, tokens }: IPreviewSectionProps) {
  const isFinance = input.domain === 'finance'

  return (
    <section
      id='preview'
      aria-labelledby='preview-title'
      tabIndex={-1}
      className='flex flex-col gap-4 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50'
    >
      <h2 id='preview-title' className='text-xl font-semibold'>
        미리보기
      </h2>
      <div className='grid gap-4 xl:grid-cols-2'>
        {MODES.map(mode => (
          <PreviewSurface key={mode} mode={mode} variables={toPreviewCssVariables(tokens, mode)}>
            <PreviewShowcase mode={mode} />
            {isFinance ? <FinanceShowcase /> : null}
            {isFinance ? <WithdrawalExample mode={mode} /> : null}
          </PreviewSurface>
        ))}
      </div>
    </section>
  )
}
