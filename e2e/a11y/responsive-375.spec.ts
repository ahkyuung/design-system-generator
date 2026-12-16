// covers: E2E-A11Y-04, WEB-08
import { expect, test } from '../_support/fixtures'
import { FINANCE_KR_INPUT } from '../_support/inputs'
import { designSystemPath, previewRegion } from '../_support/selectors'

// @mobile: mobile 프로젝트(375×812)에서도 실행. desktop 프로젝트(1280)에서는 같은 단언으로 넓은 화면 기록을 남김
test.describe('반응형', () => {
  test('결과 화면 → 가로 스크롤이 없고, 화면 전체 스크린샷을 첨부한다', { tag: '@mobile' }, async ({ page, createDesignSystem }, testInfo) => {
    const created = await createDesignSystem(FINANCE_KR_INPUT)
    await page.goto(designSystemPath(created.id))
    await expect(previewRegion(page, 'dark')).toBeVisible()

    const { scrollWidth, innerWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }))

    expect(scrollWidth).toBeLessThanOrEqual(innerWidth)
    // 보고 첨부용 기록이다. 비교 판정에 쓰지 않는다 (e2e-common.md §6)
    const screenshotPath = testInfo.outputPath(`result-${innerWidth}px.png`)
    await page.screenshot({ path: screenshotPath, fullPage: true })
    await testInfo.attach(`${innerWidth}px`, { path: screenshotPath, contentType: 'image/png' })
  })
})
