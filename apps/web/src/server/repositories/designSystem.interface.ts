import 'server-only'

import type { INormalizedInput } from '@dsg/core'

export interface INewDesignSystem {
  id: string
  input: INormalizedInput
  generatorMajor: number
}

export interface IStoredDesignSystem extends INewDesignSystem {
  createdAt: Date
}
