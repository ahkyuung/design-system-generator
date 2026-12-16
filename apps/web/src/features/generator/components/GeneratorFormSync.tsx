'use client'

import { useEffect } from 'react'

import { useFormContext } from 'react-hook-form'

import type { TGeneratorFormValues } from '../generator.interface'

interface IGeneratorFormSyncProps {
  values: TGeneratorFormValues
}

export default function GeneratorFormSync({ values }: IGeneratorFormSyncProps) {
  const { reset } = useFormContext<TGeneratorFormValues>()

  // 입력 폼은 레이아웃에 있어 결과 주소가 바뀌어도 다시 마운트되지 않으므로 폼 상태를 결과 입력으로 맞춤
  useEffect(() => {
    reset(values)
  }, [reset, values])

  return null
}
