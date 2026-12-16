/** API-02 */
export const GENERATOR_MAJOR = 1

export type { IOklch } from './color/color.interface'
export { getContrastRatio } from './color/contrast'
export { isInSrgbGamut } from './color/gamut'
export { formatOklch, hexToOklch, oklchToHex } from './color/oklch'
export type { INormalizedInput, TDesignSystemInput, TDomain, TPriceConvention, TRadius } from './input'
export { DOMAINS, designSystemInputSchema, normalizeInput, PRICE_CONVENTIONS, RADII } from './input'
export type { ICreatePaletteOptions, TPalette, TPaletteSet } from './palette'
export { createPalette, createPalettes } from './palette'
export type { TDomainPaletteName, TPaletteStep } from './palette.constant'
export { DOMAIN_PALETTE_NAMES, PALETTE_STEPS } from './palette.constant'
export type { ITokenSet, TModeTokens } from './tokens'
export { createTokens } from './tokens'
export type { TCoreTokenName, TFinanceTokenName, TMode, TStatus, TTokenName } from './tokens.constant'
export { CORE_TOKEN_NAMES, FINANCE_TOKEN_NAMES, MODES, STATUSES } from './tokens.constant'
