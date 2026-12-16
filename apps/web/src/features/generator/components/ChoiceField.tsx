'use client'

import { Controller, useFormContext } from 'react-hook-form'

import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'

import type { IChoiceOption, TGeneratorFormValues } from '../generator.interface'

type TChoiceFieldName = 'domain' | 'priceConvention' | 'radius'

interface IChoiceFieldProps {
  name: TChoiceFieldName
  legend: string
  options: readonly IChoiceOption<string>[]
  onValueChange?: (value: string) => void
}

export default function ChoiceField({ name, legend, options, onValueChange }: IChoiceFieldProps) {
  const { control } = useFormContext<TGeneratorFormValues>()

  const legendId = `${name}-legend`

  return (
    <fieldset className='flex flex-col gap-3'>
      <legend id={legendId} className='mb-3 text-sm font-medium'>
        {legend}
      </legend>
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <RadioGroup
            aria-labelledby={legendId}
            value={field.value ?? ''}
            onValueChange={value => {
              field.onChange(value)
              onValueChange?.(value)
            }}
            name={field.name}
            className='flex flex-wrap gap-x-4 gap-y-2'
          >
            {options.map(option => {
              const itemId = `${name}-${option.value}`
              return (
                <div key={option.value} className='flex items-center gap-2'>
                  <RadioGroupItem id={itemId} value={option.value} />
                  <Label htmlFor={itemId} className='font-normal'>
                    {option.label}
                  </Label>
                </div>
              )
            })}
          </RadioGroup>
        )}
      />
    </fieldset>
  )
}
