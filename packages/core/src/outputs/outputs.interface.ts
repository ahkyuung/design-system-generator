import type { IContrastReport } from '../contrast-checks.interface'
import type { INormalizedInput } from '../input'
import type { TPaletteSet } from '../palette'
import type { ITokenSet } from '../tokens'

export interface IOutputContext {
  generatorVersion: string
  input: INormalizedInput
  palettes: TPaletteSet
  tokens: ITokenSet
  report: IContrastReport
}

export type TCssVariable = readonly [name: string, value: string]

export interface IThemeVariables {
  light: TCssVariable[]
  dark: TCssVariable[]
  theme: TCssVariable[]
}
