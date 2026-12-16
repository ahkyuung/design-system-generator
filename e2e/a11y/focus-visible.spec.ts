// covers: E2E-A11Y-03, WEB-08
import { collectFocusIndicators } from '../_support/a11y'
import { expect, test } from '../_support/fixtures'
import { FINANCE_KR_INPUT } from '../_support/inputs'
import { designSystemPath, previewRegion } from '../_support/selectors'

/** 결과 화면의 탭 이동 상한. 실제 상호작용 요소 수보다 넉넉하게 잡음(무한 반복 방지) */
const MAX_TAB_STOPS = 300
/** 결과 화면에서 적어도 이만큼은 탭으로 닿아야 함(폼 7개 + 결과 구역 링크 4개 + 미리보기·파일 영역) */
const MIN_TAB_STOPS = 20

test.describe('포커스 표시', () => {
  test('결과 화면에서 탭으로 이동한 모든 상호작용 요소 → 포커스 표시가 보인다', async ({ page, createDesignSystem }) => {
    const created = await createDesignSystem(FINANCE_KR_INPUT)
    await page.goto(designSystemPath(created.id))
    await expect(previewRegion(page, 'dark')).toBeVisible()

    const indicators = await collectFocusIndicators(page, MAX_TAB_STOPS)

    expect(indicators.length).toBeGreaterThanOrEqual(MIN_TAB_STOPS)
    expect(indicators.filter(indicator => !indicator.isVisible)).toEqual([])
  })
})
