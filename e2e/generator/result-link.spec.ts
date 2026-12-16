// covers: E2E-GEN-20, WEB-02, WEB-08
import { expect, test } from '../_support/fixtures'
import { DESIGN_SYSTEM_URL_PATTERN, generateButton, inputSummary, nameInput, resultLink, statusRegion } from '../_support/selectors'

test.describe('좁은 화면에서 생성한 뒤', () => {
  test.use({ viewport: { width: 375, height: 812 } })

  test('생성이 끝나면 → 포커스는 생성하기에 남고, 다음 Tab의 결과 보기 링크로 결과 상단 입력 요약에 포커스를 옮길 수 있다', async ({
    page,
    uniqueName,
  }) => {
    await page.goto('/')
    await nameInput(page).fill(uniqueName())
    await generateButton(page).focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(DESIGN_SYSTEM_URL_PATTERN)
    await expect(statusRegion(page)).toContainText('생성 완료')
    await expect(generateButton(page)).toBeFocused()

    await page.keyboard.press('Tab')
    await expect(resultLink(page)).toBeFocused()
    await page.keyboard.press('Enter')

    await expect(inputSummary(page)).toBeFocused()
    await expect(inputSummary(page)).toBeInViewport()
  })
})

test.describe('넓은 화면에서 생성한 뒤', () => {
  test('생성이 끝나도 → 결과가 옆에 보이므로 결과 보기 링크가 없다', async ({ page, uniqueName }) => {
    await page.goto('/')
    await nameInput(page).fill(uniqueName())
    await generateButton(page).click()
    await expect(statusRegion(page)).toContainText('생성 완료')

    await expect(resultLink(page)).toBeHidden()
    await expect(inputSummary(page)).toBeInViewport()
  })
})
