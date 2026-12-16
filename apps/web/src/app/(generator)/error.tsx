'use client'

import { Button } from '@/components/ui/button'

interface IGeneratorErrorProps {
  error: unknown
  retry: () => void
}

export default function GeneratorError({ retry }: IGeneratorErrorProps) {
  return (
    <section role='alert' aria-labelledby='error-title' className='flex flex-col items-start gap-3 rounded-lg border border-destructive p-6'>
      <h2 id='error-title' className='text-xl font-semibold'>
        결과를 불러오지 못했습니다
      </h2>
      <p className='text-sm text-muted-foreground'>잠시 후 다시 시도하거나, 같은 입력으로 다시 생성하세요.</p>
      <Button type='button' variant='outline' onClick={retry}>
        다시 시도
      </Button>
    </section>
  )
}
