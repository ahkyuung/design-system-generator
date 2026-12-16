import type { IOklch } from './color/color.interface'
import { quantizeOklchInSrgbGamut } from './color/gamut'
import { hexToOklch, isAchromatic } from './color/oklch'
import type { INormalizedInput } from './input'
import type { TDomainPaletteName, TPaletteStep } from './palette.constant'
import { DOMAIN_PALETTE_CHROMA, DOMAIN_PALETTE_HUES, NEUTRAL_CHROMA, STEP_CHROMA_FACTOR, STEP_LIGHTNESS } from './palette.constant'

export type TPalette = Record<TPaletteStep, IOklch>

export type TBasePaletteName = 'brand' | 'neutral'

export type TPaletteSet = Record<TBasePaletteName, TPalette> & Partial<Record<TDomainPaletteName, TPalette>>

export interface ICreatePaletteOptions {
  flatChroma?: boolean
}

export const createPalette = (hue: number, chroma: number, options: ICreatePaletteOptions = {}): TPalette => {
  const createStep = (step: TPaletteStep): IOklch => {
    const stepChroma = options.flatChroma ? chroma : chroma * STEP_CHROMA_FACTOR[step]
    return quantizeOklchInSrgbGamut({ l: STEP_LIGHTNESS[step], c: stepChroma, h: hue })
  }
  return {
    50: createStep(50),
    100: createStep(100),
    200: createStep(200),
    300: createStep(300),
    400: createStep(400),
    500: createStep(500),
    600: createStep(600),
    700: createStep(700),
    800: createStep(800),
    900: createStep(900),
    950: createStep(950),
  }
}

export const createDomainPalette = (name: TDomainPaletteName): TPalette => createPalette(DOMAIN_PALETTE_HUES[name], DOMAIN_PALETTE_CHROMA)

export const createPalettes = (input: Readonly<INormalizedInput>): TPaletteSet => {
  const brandColor = hexToOklch(input.brandColor)
  // PAL-05: 무채색의 색상각은 입력마다 흔들리는 값이라 결과에 섞이지 않게 0으로 고정
  const isBrandAchromatic = isAchromatic(brandColor)
  const hue = isBrandAchromatic ? 0 : brandColor.h
  const brand = createPalette(hue, isBrandAchromatic ? 0 : brandColor.c)
  const neutral = createPalette(hue, isBrandAchromatic ? 0 : NEUTRAL_CHROMA, { flatChroma: true })
  if (input.domain !== 'finance') {
    return { brand, neutral }
  }
  return {
    brand,
    neutral,
    red: createDomainPalette('red'),
    amber: createDomainPalette('amber'),
    green: createDomainPalette('green'),
    blue: createDomainPalette('blue'),
  }
}
