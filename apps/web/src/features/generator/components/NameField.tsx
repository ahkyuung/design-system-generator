'use client'

import { useFormContext } from 'react-hook-form'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

import type { TGeneratorFormValues } from '../generator.interface'
import FieldError from './FieldError'

const INPUT_ID = 'design-system-name'
const ERROR_ID = 'design-system-name-error'
const DESCRIPTION_ID = 'design-system-name-description'

export default function NameField() {
  const { register, getFieldState, formState } = useFormContext<TGeneratorFormValues>()
  const { error } = getFieldState('name', formState)

  const hasError = error !== undefined

  return (
    <div className='flex flex-col gap-2'>
      <Label htmlFor={INPUT_ID}>이름</Label>
      <Input
        id={INPUT_ID}
        className='font-mono'
        autoComplete='off'
        spellCheck={false}
        aria-invalid={hasError}
        aria-describedby={hasError ? ERROR_ID : DESCRIPTION_ID}
        {...register('name')}
      />
      {hasError ? null : (
        <p id={DESCRIPTION_ID} className='text-xs text-muted-foreground'>
          소문자로 시작하는 2~32자, 소문자·숫자·하이픈
        </p>
      )}
      <FieldError id={ERROR_ID} message={error?.message} />
    </div>
  )
}
