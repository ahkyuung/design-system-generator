// covers: E2E-GEN-11, WEB-02
import { expect, test } from '../_support/fixtures'
import { DESIGN_SYSTEM_URL_PATTERN, generateButton, nameInput } from '../_support/selectors'

test.describe('생성 요청 중', () => {
  test('응답을 기다리는 동안 → 버튼이 비활성화되고 "생성 중…"이 보인다', async ({ page, uniqueName }) => {
    // 실제 시간 대기 대신 프로미스로 응답을 붙잡아 둔다 (e2e-generator.md 필수 단언)
    let releaseRequest = () => {}
    const requestHeld = new Promise<void>(resolve => {
      releaseRequest = resolve
    })
    await page.route('**/api/design-systems', async route => {
      await requestHeld
      await route.continue()
    })
    await page.goto('/')
    await nameInput(page).fill(uniqueName())

    await generateButton(page).click()

    await expect(generateButton(page)).toBeDisabled()
    await expect(generateButton(page)).toHaveText('생성 중…')

    releaseRequest()
    await expect(page).toHaveURL(DESIGN_SYSTEM_URL_PATTERN)
    await expect(generateButton(page)).toHaveText('생성하기')
    await expect(generateButton(page)).toBeEnabled()
  })
})
