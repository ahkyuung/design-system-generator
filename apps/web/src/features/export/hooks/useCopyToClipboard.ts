import { useState } from 'react'

import type { Nullable } from '@/lib/types'

import { writeClipboardText } from '../export.util'

interface ICopyResult {
  label: string
  isCopied: boolean
  sequence: number
}

export const useCopyToClipboard = () => {
  const [lastCopy, setLastCopy] = useState<Nullable<ICopyResult>>(null)

  const copy = async (text: string, label: string) => {
    const isCopied = await writeClipboardText(text, navigator.clipboard)
    setLastCopy(previous => ({ label, isCopied, sequence: (previous?.sequence ?? 0) + 1 }))
  }

  return { copy, lastCopy }
}
