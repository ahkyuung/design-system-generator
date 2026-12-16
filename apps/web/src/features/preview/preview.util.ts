import type { ITokenSet, TMode, TPaletteSet, TPaletteStep } from '@dsg/core'
import { CORE_TOKEN_NAMES, DOMAIN_PALETTE_NAMES, FINANCE_TOKEN_NAMES, formatOklch, oklchToHex, PALETTE_STEPS } from '@dsg/core'

export type TCssVariables = Record<`--${string}`, string>

export const toPreviewCssVariables = (tokens: Readonly<ITokenSet>, mode: TMode): TCssVariables => {
  const modeTokens = tokens[mode]
  const variables: TCssVariables = { '--radius': tokens.radius }
  for (const name of [...CORE_TOKEN_NAMES, ...FINANCE_TOKEN_NAMES]) {
    const color = modeTokens[name]
    if (color !== undefined) variables[`--${name}`] = formatOklch(color)
  }
  return variables
}

export interface IPaletteSwatch {
  step: TPaletteStep
  oklch: string
  hex: string
}

export interface IPaletteView {
  name: string
  swatches: IPaletteSwatch[]
}

const BASE_PALETTE_NAMES = ['brand', 'neutral'] as const

export const toPaletteViews = (palettes: Readonly<TPaletteSet>): IPaletteView[] =>
  [...BASE_PALETTE_NAMES, ...DOMAIN_PALETTE_NAMES].flatMap(name => {
    const palette = palettes[name]
    if (palette === undefined) return []
    return [{ name, swatches: PALETTE_STEPS.map(step => ({ step, oklch: formatOklch(palette[step]), hex: oklchToHex(palette[step]) })) }]
  })
