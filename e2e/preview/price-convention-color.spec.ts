// covers: E2E-PRV-03, SEM-02, INPUT-03
import { fetchThemeCssVars } from '../_support/api'
import { toComparableColor } from '../_support/color'
import { expect, test } from '../_support/fixtures'
import { FINANCE_GLOBAL_SAME_COLOR_INPUT, FINANCE_KR_INPUT } from '../_support/inputs'
import { designSystemPath, priceList } from '../_support/selectors'

test.describe('가격 관례 반영', () => {
  test('같은 색으로 한국·글로벌 관례 각각 생성 → 양수 가격 색이 서로 다르고 각 테마의 price-up과 같다', async ({
    page,
    request,
    createDesignSystem,
  }) => {
    const korean = await createDesignSystem(FINANCE_KR_INPUT)
    const global = await createDesignSystem(FINANCE_GLOBAL_SAME_COLOR_INPUT)
    const koreanVars = await fetchThemeCssVars(request, korean.id)
    const globalVars = await fetchThemeCssVars(request, global.id)
    // 양수 가격의 스크린리더 설명 "상승"은 가격 요소 안에 있어 같은 색을 물려받는다
    const risingPrice = () => priceList(page, 'light').getByText('상승', { exact: true })

    await page.goto(designSystemPath(korean.id))
    const koreanColor = await toComparableColor(page, await risingPrice().evaluate(element => getComputedStyle(element).color))
    await page.goto(designSystemPath(global.id))
    const globalColor = await toComparableColor(page, await risingPrice().evaluate(element => getComputedStyle(element).color))

    expect(koreanColor).not.toEqual(globalColor)
    expect(koreanColor).toEqual(await toComparableColor(page, koreanVars.light['price-up'] ?? ''))
    expect(globalColor).toEqual(await toComparableColor(page, globalVars.light['price-up'] ?? ''))
  })
})
