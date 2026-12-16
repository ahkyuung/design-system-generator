import { useState } from 'react'

import type { Nullable } from '@/lib/types'

interface ICopyResult {
  label: string
  isCopied: boolean
}

export const useCopyToClipboard = () => {
  const [lastCopy, setLastCopy] = useState<Nullable<ICopyResult>>(null)

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setLastCopy({ label, isCopied: true })
    } catch {
      setLastCopy({ label, isCopied: false })
    }
  }

  return { copy, lastCopy }
}
