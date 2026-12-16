import 'server-only'

import type { IGenerateResult } from '@dsg/core'

export interface IDesignSystem {
  id: string
  result: IGenerateResult
}

export interface ICreateDesignSystemResult {
  isCreated: boolean
  designSystem: IDesignSystem
}
