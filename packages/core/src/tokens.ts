import type { IOklch } from './color/color.interface'
import { getContrastRatio } from './color/contrast'
import { quantizeOklchInSrgbGamut } from './color/gamut'
import { hexToOklch } from './color/oklch'
import type { INormalizedInput } from './input'
import { DEFAULT_PRICE_CONVENTION, RADIUS_VALUES } from './input'
import type { TPalette, TPaletteSet } from './palette'
import { createDomainPalette } from './palette'
import type { TCoreTokenName, TFinanceTokenName, TMode, TTokenName } from './tokens.constant'
import {
  CORE_TOKEN_NAMES,
  CORE_TOKEN_SOURCES,
  FIXED_FOREGROUND_TOKEN_NAMES,
  PRICE_TOKEN_NAMES,
  PRICE_TOKEN_SOURCES,
  STATUS_TOKEN_NAMES,
  STATUS_TOKEN_SOURCES,
  WHITE,
} from './tokens.constant'
import type { TColorSource, TPaletteName } from './tokens.interface'

export type TModeTokens = Record<TCoreTokenName, IOklch> & Partial<Record<TFinanceTokenName, IOklch>>

export interface ITokenSet {
  light: TModeTokens
  dark: TModeTokens
  radius: string
  fixedForeground: ReadonlySet<TTokenName>
}

const copyColor = (color: Readonly<IOklch>): IOklch => ({ l: color.l, c: color.c, h: color.h })

const createRecord = <TKey extends string>(keys: readonly TKey[], createValue: (key: TKey) => IOklch): Record<TKey, IOklch> =>
  // Object.fromEntries는 키 타입을 string으로 넓힘. keys는 TKey를 파생한 상수 배열이라 TKey 전부를 담음
  Object.fromEntries(keys.map(key => [key, createValue(key)])) as Record<TKey, IOklch>

const selectPrimaryForeground = (primary: Readonly<IOklch>, neutral950: Readonly<IOklch>): Readonly<IOklch> =>
  getContrastRatio(WHITE, primary) >= getContrastRatio(neutral950, primary) ? WHITE : neutral950

/** destructive용 red 팔레트는 도메인과 무관하게 필요해 `palettes`에 없으면 안에서 생성 */
export const createTokens = (palettes: Readonly<TPaletteSet>, input: Readonly<INormalizedInput>): ITokenSet => {
  const sourcePalettes: Record<TPaletteName, TPalette> = {
    brand: palettes.brand,
    neutral: palettes.neutral,
    red: palettes.red ?? createDomainPalette('red'),
    amber: palettes.amber ?? createDomainPalette('amber'),
    green: palettes.green ?? createDomainPalette('green'),
    blue: palettes.blue ?? createDomainPalette('blue'),
  }
  // 대비 판정·보정이 결과물과 같은 값으로 이뤄지게 입력 색도 결과물 정밀도로 맞춤 (CON-04)
  const primary = quantizeOklchInSrgbGamut(hexToOklch(input.brandColor))
  const primaryForeground = selectPrimaryForeground(primary, sourcePalettes.neutral[950])

  const resolveColor = (source: TColorSource): IOklch => {
    if (source === 'white') return copyColor(WHITE)
    if (source === 'brandColor') return copyColor(primary)
    if (source === 'whiteOrNeutral950') return copyColor(primaryForeground)
    const [paletteName, step] = source
    return copyColor(sourcePalettes[paletteName][step])
  }

  const createModeTokens = (mode: TMode): TModeTokens => {
    const coreTokens = createRecord(CORE_TOKEN_NAMES, name => resolveColor(CORE_TOKEN_SOURCES[name][mode]))
    if (input.domain !== 'finance') {
      return coreTokens
    }
    const priceSources = PRICE_TOKEN_SOURCES[input.priceConvention ?? DEFAULT_PRICE_CONVENTION]
    return {
      ...coreTokens,
      ...createRecord(PRICE_TOKEN_NAMES, name => resolveColor(priceSources[name][mode])),
      ...createRecord(STATUS_TOKEN_NAMES, name => resolveColor(STATUS_TOKEN_SOURCES[name][mode])),
    }
  }

  return {
    light: createModeTokens('light'),
    dark: createModeTokens('dark'),
    radius: RADIUS_VALUES[input.radius],
    fixedForeground: new Set<TTokenName>(FIXED_FOREGROUND_TOKEN_NAMES),
  }
}
