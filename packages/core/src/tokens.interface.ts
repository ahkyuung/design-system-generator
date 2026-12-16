import type { TBasePaletteName } from './palette'
import type { TDomainPaletteName, TPaletteStep } from './palette.constant'

export type TPaletteName = TBasePaletteName | TDomainPaletteName

export type TColorSource = 'white' | 'brandColor' | 'whiteOrNeutral950' | readonly [TPaletteName, TPaletteStep]

export interface IModeColorSources {
  light: TColorSource
  dark: TColorSource
}
