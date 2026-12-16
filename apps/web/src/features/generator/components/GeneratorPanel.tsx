'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { designSystemInputSchema } from '@dsg/core'

import { zodResolver } from '@hookform/resolvers/zod'
import { CircleAlert } from 'lucide-react'
import { FormProvider, useForm, useWatch } from 'react-hook-form'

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
}

export default function GeneratorPanel() {
  const router = useRouter()
  const pathname = usePathname()
  const form = useForm<TGeneratorFormValues>({
    defaultValues: GENERATOR_DEFAULT_VALUES,
    resolver: zodResolver(designSystemInputSchema),
  })
  const domain = useWatch({ control: form.control, name: 'domain' })
  const { mutate, isPending: isRequesting, error } = useCreateDesignSystem()
  const [isNavigating, startNavigation] = useTransition()
  const [completed, setCompleted] = useState<Nullable<ICompletedGeneration>>(null)

  const isFinance = domain === 'finance'
  const isPending = isRequesting || isNavigating
  const statusMessage = completed !== null && pathname === toDesignSystemPath(completed.id) ? completed.message : ''
  const hasFieldIssue = error !== null && error.issues.some(issue => isGeneratorFieldName(issue.path))
  const alertMessage = error !== null && !hasFieldIssue ? error.message : null

  const handleCreated = (result: ICreatedDesignSystem) => {
    setCompleted({ id: result.id, message: formatGenerationStatus(result.checkStatuses) })
    startNavigation(() => router.push(toDesignSystemPath(result.id)))
  }

  const handleValidSubmit = async (values: TGeneratorFormValues) => {
    // 버튼이 aria-disabled라 요청 중에도 제출 이벤트가 옴
    if (isPending) return
    await mutate(values, {
      onSuccess: handleCreated,
      onError: requestError => {
        for (const issue of requestError.issues) {
          if (isGeneratorFieldName(issue.path)) form.setError(issue.path, { message: issue.message })
        }
      },
    })
  }

  return (
    <FormProvider {...form}>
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
        <ChoiceField name='domain' legend='도메인' options={DOMAIN_OPTIONS} />
        {isFinance ? <ChoiceField name='priceConvention' legend='가격 관례' options={PRICE_CONVENTION_OPTIONS} /> : null}
        <ChoiceField name='radius' legend='둥글기' options={RADIUS_OPTIONS} />
        {/* disabled면 포커스를 잃어 키보드 사용자가 처음 위치로 돌아가므로 aria-disabled 사용 */}
        <Button type='submit' aria-disabled={isPending} className='self-start aria-disabled:pointer-events-none aria-disabled:opacity-50'>
          {isPending ? '생성 중…' : '생성하기'}
        </Button>
        {/* output의 암묵 역할은 status(aria-live=polite) */}
        <output className='block min-h-6 text-sm text-muted-foreground'>{statusMessage}</output>
      </form>
    </FormProvider>
  )
}
