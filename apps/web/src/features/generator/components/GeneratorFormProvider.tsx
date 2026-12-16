'use client'

import type { ReactNode } from 'react'

import { designSystemInputSchema } from '@dsg/core'

import { zodResolver } from '@hookform/resolvers/zod'
import { FormProvider, useForm } from 'react-hook-form'

import { GENERATOR_DEFAULT_VALUES } from '../generator.constant'
import type { TGeneratorFormValues } from '../generator.interface'

interface IGeneratorFormProviderProps {
  children: ReactNode
}

export default function GeneratorFormProvider({ children }: IGeneratorFormProviderProps) {
  const form = useForm<TGeneratorFormValues>({
    defaultValues: GENERATOR_DEFAULT_VALUES,
    resolver: zodResolver(designSystemInputSchema),
  })

  return <FormProvider {...form}>{children}</FormProvider>
}
