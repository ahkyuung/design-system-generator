import type { INormalizedInput } from '@dsg/core'

import InputSummary from './InputSummary'

interface IOutdatedDesignSystemNoticeProps {
  message: string
  input: INormalizedInput
  generatorMajor: number
}

export default function OutdatedDesignSystemNotice({ message, input, generatorMajor }: IOutdatedDesignSystemNoticeProps) {
  return (
    <div className='flex min-w-0 flex-col gap-10'>
      <section aria-labelledby='outdated-title' className='flex flex-col items-start gap-3 rounded-lg border border-border p-6'>
        <h2 id='outdated-title' className='text-xl font-semibold'>
          이전 버전의 생성기로 만든 결과
        </h2>
        <p className='text-sm'>{message}</p>
        <p className='text-sm text-muted-foreground'>입력 폼에 저장된 입력을 채워 두었어요. 생성하기를 누르면 지금 버전의 생성기로 다시 만들어요.</p>
        <a
          href='#brand-color'
          className='rounded-sm text-sm text-foreground underline underline-offset-4 outline-none hover:decoration-2 focus-visible:ring-3 focus-visible:ring-ring/50'
        >
          입력 폼으로 이동
        </a>
      </section>
      <InputSummary input={input} generatorLabel={`이전 주 버전 ${generatorMajor}`} />
    </div>
  )
}
