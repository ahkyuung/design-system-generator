// covers: E2E-PRV-04, E2E-PRV-05, PAL-02, PAL-05, WEB-04
import { DOMAIN_PALETTE_NAMES, formatOklch, generate, oklchToHex, PALETTE_STEPS } from '@dsg/core'

import { expect, test } from '../_support/fixtures'
import { ACHROMATIC_INPUT, FINANCE_KR_INPUT } from '../_support/inputs'
import { designSystemPath } from '../_support/selectors'

const PALETTE_NAMES = ['brand', 'neutral', ...DOMAIN_PALETTE_NAMES] as const

test.describe('팔레트 견본', () => {
  test('금융 결과 → 팔레트마다 견본 11개, 견본마다 단계 이름·oklch·hex 글자가 core 결과와 같다', async ({ page, createDesignSystem }) => {
    const created = await createDesignSystem(FINANCE_KR_INPUT)
    // 기대값 출처: 같은 입력의 core generate() (e2e-common.md §6-2)
    const { palettes } = generate(created.input)
    const expectedTexts = PALETTE_NAMES.flatMap(name =>
      PALETTE_STEPS.map(step => {
        const color = palettes[name]?.[step]
        return color === undefined ? '' : `${step}${formatOklch(color)}${oklchToHex(color)}`
      })
    )

    await page.goto(designSystemPath(created.id))

    await expect(page.getByTestId(/^palette-/)).toHaveCount(PALETTE_NAMES.length * PALETTE_STEPS.length)
    await expect(page.getByTestId(/^palette-/)).toHaveText(expectedTexts)
  })

  test('무채색 입력(#808080) 결과 → 브랜드 팔레트 견본의 oklch 글자가 모두 채도 0이다', async ({ page, createDesignSystem }) => {
    const created = await createDesignSystem(ACHROMATIC_INPUT)

    await page.goto(designSystemPath(created.id))

    await expect(page.getByTestId(/^palette-brand-/)).toHaveText(
      PALETTE_STEPS.map(step => new RegExp(`^${step}oklch\\([0-9.]+ 0 [0-9.]+\\)#[0-9a-f]{6}$`))
    )
  })
})
