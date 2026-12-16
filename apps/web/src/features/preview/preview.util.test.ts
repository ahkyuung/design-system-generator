import { generate, oklchToHex, toRegistryItems } from '@dsg/core'

import { describe, expect, it } from 'vitest'

import { toPaletteViews, toPreviewCssVariables } from './preview.util'

const FINANCE_KR = generate({ brandColor: '#2563eb', name: 'acme-bank', domain: 'finance', priceConvention: 'kr' })
const GENERAL = generate({ brandColor: '#2563eb', name: 'acme-shop' })

/** 결과물 테마의 cssVars (OUT-02와 같은 값). 기대값의 출처 */
const getThemeCssVars = (result: ReturnType<typeof generate>) => {
  const theme = toRegistryItems(result, 'http://localhost:3100/registry/0123456789abcdef').items.find(entry => entry.slug === 'theme')
  if (!theme?.item.cssVars) throw new Error('테마 항목에 cssVars가 없습니다')
  return theme.item.cssVars
}

const parseOklch = (text: string) => {
  const [l = Number.NaN, c = Number.NaN, h = Number.NaN] = (/^oklch\((\S+) (\S+) (\S+)\)$/.exec(text) ?? []).slice(1).map(Number)
  return { l, c, h }
}

const toPrefixed = (variables: Record<string, string>) => Object.fromEntries(Object.entries(variables).map(([name, value]) => [`--${name}`, value]))

describe('toPreviewCssVariables (WEB-03)', () => {
  it('라이트 변수가 결과물 테마의 light cssVars(radius 포함)와 같다', () => {
    const variables = toPreviewCssVariables(FINANCE_KR.tokens, 'light')

    expect(variables).toEqual(toPrefixed(getThemeCssVars(FINANCE_KR).light))
  })

  it('다크 변수가 결과물 테마의 dark cssVars와 같고 radius를 함께 넣는다', () => {
    const variables = toPreviewCssVariables(FINANCE_KR.tokens, 'dark')

    expect(variables).toEqual({ ...toPrefixed(getThemeCssVars(FINANCE_KR).dark), '--radius': FINANCE_KR.tokens.radius })
  })

  it('모든 키가 --로 시작한다 (T-07)', () => {
    const variables = toPreviewCssVariables(FINANCE_KR.tokens, 'light')

    expect(Object.keys(variables).every(key => key.startsWith('--'))).toBe(true)
  })

  it('일반 도메인이면 금융 토큰 변수가 없다 (SEM-02)', () => {
    const variables = toPreviewCssVariables(GENERAL.tokens, 'light')

    expect(Object.keys(variables).filter(key => key.startsWith('--price-') || key.startsWith('--status-'))).toEqual([])
  })
})

describe('toPaletteViews (WEB-04)', () => {
  it('금융이면 brand, neutral, red, amber, green, blue 순서로 팔레트마다 견본 11개다', () => {
    const views = toPaletteViews(FINANCE_KR.palettes)

    expect(views.map(view => [view.name, view.swatches.length])).toEqual([
      ['brand', 11],
      ['neutral', 11],
      ['red', 11],
      ['amber', 11],
      ['green', 11],
      ['blue', 11],
    ])
  })

  it('일반이면 brand, neutral만 있다', () => {
    const views = toPaletteViews(GENERAL.palettes)

    expect(views.map(view => view.name)).toEqual(['brand', 'neutral'])
  })

  it('견본의 hex는 같은 견본의 oklch 글자를 hex로 바꾼 값이다 (PAL-01)', () => {
    const views = toPaletteViews(FINANCE_KR.palettes)

    const mismatched = views.flatMap(view =>
      view.swatches.filter(swatch => oklchToHex(parseOklch(swatch.oklch)) !== swatch.hex).map(swatch => `${view.name}-${swatch.step}`)
    )

    expect(mismatched).toEqual([])
  })

  it('견본마다 oklch와 hex 글자가 있다', () => {
    const [brand] = toPaletteViews(FINANCE_KR.palettes)

    expect(brand?.swatches[5]).toEqual({ step: 500, oklch: expect.stringMatching(/^oklch\(/), hex: expect.stringMatching(/^#[0-9a-f]{6}$/) })
  })
})
