'use client'

import type { ChangeEvent, ClipboardEvent } from 'react'

import { useFormContext, useWatch } from 'react-hook-form'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

import { GENERATOR_DEFAULT_VALUES } from '../generator.constant'
import type { TGeneratorFormValues } from '../generator.interface'
import { toColorPickerValue, toHexInputValue } from '../generator.util'
import FieldError from './FieldError'

const HEX_INPUT_ID = 'brand-color'
const PICKER_ID = 'brand-color-picker'
const ERROR_ID = 'brand-color-error'

export default function BrandColorField() {
  const { register, setValue, getFieldState, formState } = useFormContext<TGeneratorFormValues>()
  const brandColor = useWatch<TGeneratorFormValues, 'brandColor'>({ name: 'brandColor' })
  const { error } = getFieldState('brandColor', formState)

  const pickerValue = toColorPickerValue(brandColor) ?? GENERATOR_DEFAULT_VALUES.brandColor
  const hasError = error !== undefined

  const handleHexPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault()
    setValue('brandColor', toHexInputValue(event.clipboardData.getData('text')), { shouldDirty: true, shouldValidate: formState.isSubmitted })
  }

  const handlePickerChange = (event: ChangeEvent<HTMLInputElement>) => {
    setValue('brandColor', event.target.value, { shouldDirty: true, shouldValidate: formState.isSubmitted })
  }

  return (
    <div className='flex flex-col gap-2'>
      <Label htmlFor={HEX_INPUT_ID}>브랜드 색</Label>
      <div className='flex items-center gap-2'>
        <Label htmlFor={PICKER_ID} className='sr-only'>
          브랜드 색 선택기
        </Label>
        <Input id={PICKER_ID} type='color' value={pickerValue} onChange={handlePickerChange} className='h-9 w-12 shrink-0 cursor-pointer p-1' />
        <Input
          id={HEX_INPUT_ID}
          className='font-mono'
          autoComplete='off'
          spellCheck={false}
          aria-invalid={hasError}
          aria-describedby={hasError ? ERROR_ID : undefined}
          onPaste={handleHexPaste}
          {...register('brandColor')}
        />
      </div>
      <FieldError id={ERROR_ID} message={error?.message} />
    </div>
  )
}
