import 'server-only'

import type { IGenerateResult, INormalizedInput } from '@dsg/core'

export interface IDesignSystem {
  id: string
  result: IGenerateResult
}

export interface ICreateDesignSystemResult {
  isCreated: boolean
  designSystem: IDesignSystem
}

export type TDesignSystemPageData =
  | { isOutdated: false; designSystem: IDesignSystem }
  | { isOutdated: true; input: INormalizedInput; generatorMajor: number; message: string }
