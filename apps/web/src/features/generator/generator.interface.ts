import type { TDesignSystemInput } from '@dsg/core'

export type TGeneratorFormValues = TDesignSystemInput

export interface IChoiceOption<TValue extends string> {
  value: TValue
  label: string
}
