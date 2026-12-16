import { useState } from 'react'

import type { Nullable } from '@/lib/types'

import type { TGeneratorFormValues } from '../generator.interface'
import type { ICreatedDesignSystem } from './designSystemApi'
import { DesignSystemRequestError, postDesignSystem, UNKNOWN_ERROR_MESSAGE } from './designSystemApi'

interface IMutateOptions {
  onSuccess?: (result: ICreatedDesignSystem) => void
  onError?: (error: DesignSystemRequestError) => void
}

export const useCreateDesignSystem = () => {
  const [isPending, setIsPending] = useState(false)
  const [error, setError] = useState<Nullable<DesignSystemRequestError>>(null)

  const mutate = async (values: Readonly<TGeneratorFormValues>, options: IMutateOptions = {}) => {
    setIsPending(true)
    setError(null)
    try {
      const result = await postDesignSystem(values)
      options.onSuccess?.(result)
    } catch (caught) {
      const requestError = caught instanceof DesignSystemRequestError ? caught : new DesignSystemRequestError(UNKNOWN_ERROR_MESSAGE)
      setError(requestError)
      options.onError?.(requestError)
    } finally {
      setIsPending(false)
    }
  }

  return { mutate, isPending, error }
}
