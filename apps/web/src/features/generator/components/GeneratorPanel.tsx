'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useRef, useState, useTransition } from 'react'

import { CircleAlert } from 'lucide-react'
import { useFormContext, useWatch } from 'react-hook-form'

import { Button } from '@/components/ui/button'
import { toDesignSystemPath } from '@/lib/routes'
import type { Nullable } from '@/lib/types'

import type { ICreatedDesignSystem } from '../api/designSystemApi'
import { useCreateDesignSystem } from '../api/useCreateDesignSystem'
import { DOMAIN_OPTIONS, GENERATOR_DEFAULT_VALUES, PRICE_CONVENTION_OPTIONS, RADIUS_OPTIONS } from '../generator.constant'
import type { TGeneratorFormValues } from '../generator.interface'
import { formatGenerationStatus, isGeneratorFieldName } from '../generator.util'
import BrandColorField from './BrandColorField'
import ChoiceField from './ChoiceField'
import NameField from './NameField'

interface ICompletedGeneration {
  id: string
  message: string
  sequence: number
}

export default function GeneratorPanel() {
  const router = useRouter()
  const pathname = usePathname()
  const form = useFormContext<TGeneratorFormValues>()
  const domain = useWatch<TGeneratorFormValues, 'domain'>({ name: 'domain' })
  const { mutate, isPending: isRequesting, error } = useCreateDesignSystem()
  const [isNavigating, startNavigation] = useTransition()
  const [completed, setCompleted] = useState<Nullable<ICompletedGeneration>>(null)
  const isSubmittingRef = useRef(false)

  const isFinance = domain === 'finance'
  const isPending = isRequesting || isNavigating
  const completedHere = completed !== null && pathname === toDesignSystemPath(completed.id) ? completed : null
  const hasFieldIssue = error !== null && error.issues.some(issue => isGeneratorFieldName(issue.path))
  const alertMessage = error !== null && !hasFieldIssue ? error.message : null

  const handleCreated = (result: ICreatedDesignSystem) => {
    setCompleted(previous => ({ id: result.id, message: formatGenerationStatus(result.checkStatuses), sequence: (previous?.sequence ?? 0) + 1 }))
    startNavigation(() => router.push(toDesignSystemPath(result.id)))
  }

  const handleDomainChange = (value: string) => {
    if (value !== 'finance') form.setValue('priceConvention', GENERATOR_DEFAULT_VALUES.priceConvention)
  }

  const handleValidSubmit = async (values: TGeneratorFormValues) => {
    // aria-disabled라 요청 중에도 제출 이벤트가 옴. 다시 렌더되기 전의 두 번째 제출은 ref로 막음
    if (isPending || isSubmittingRef.current) return
    isSubmittingRef.current = true
    try {
      await mutate(values, {
        onSuccess: handleCreated,
        onError: requestError => {
          for (const issue of requestError.issues) {
            if (isGeneratorFieldName(issue.path)) form.setError(issue.path, { message: issue.message })
          }
        },
      })
    } finally {
      isSubmittingRef.current = false
    }
  }

  return (
    <form noValidate onSubmit={form.handleSubmit(handleValidSubmit)} aria-labelledby='generator-title' className='flex flex-col gap-6'>
      <h2 id='generator-title' className='text-xl font-semibold'>
        입력
      </h2>
      {alertMessage === null ? null : (
        <div role='alert' className='flex items-start gap-2 rounded-md border border-destructive p-3 text-sm text-destructive'>
          <CircleAlert aria-hidden='true' className='mt-0.5 size-4 shrink-0' />
          <p>{alertMessage}</p>
        </div>
      )}
      <BrandColorField />
      <NameField />
      <ChoiceField name='domain' legend='도메인' options={DOMAIN_OPTIONS} onValueChange={handleDomainChange} />
      {isFinance ? <ChoiceField name='priceConvention' legend='가격 관례' options={PRICE_CONVENTION_OPTIONS} /> : null}
      <ChoiceField name='radius' legend='둥글기' options={RADIUS_OPTIONS} />
      {/* disabled면 포커스를 잃어 키보드 사용자가 처음 위치로 돌아가므로 aria-disabled 사용 */}
      <Button type='submit' aria-disabled={isPending} className='self-start aria-disabled:pointer-events-none aria-disabled:opacity-50'>
        {isPending ? '생성 중…' : '생성하기'}
      </Button>
      {/* 이 페이지의 유일한 status 영역. 같은 문구도 다시 읽히도록 생성마다 글자 노드 교체 */}
      <output className='block min-h-6 text-sm text-muted-foreground'>
        {completedHere === null ? null : <span key={completedHere.sequence}>{completedHere.message}</span>}
      </output>
      {/* 좁은 화면에서는 결과가 폼 아래라 포커스를 옮기지 않고 링크만 제공 */}
      {completedHere === null ? null : (
        <a
          href='#summary'
          className='self-start rounded-sm text-sm text-foreground underline underline-offset-4 outline-none hover:decoration-2 focus-visible:ring-3 focus-visible:ring-ring/50 lg:hidden'
        >
          결과 보기
        </a>
      )}
    </form>
  )
}
