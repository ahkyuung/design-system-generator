// covers: E2E-GEN-13, WEB-02, API-07
import { expect, test } from '../_support/fixtures'
import { brandColorInput, choiceRadio, formAlert, generateButton, nameInput } from '../_support/selectors'

const INTERNAL_ERROR_BODY = { error: { code: 'INTERNAL', message: '서버 오류가 발생했습니다. 잠시 후 다시 시도하세요' } }

// 500 응답을 받으면 브라우저가 "Failed to load resource" 콘솔 오류를 남김. 이 파일에서 일부러 내는 오류
test.use({ allowedConsoleErrors: [/Failed to load resource: the server responded with a status of 500/] })

test.describe('API 오류', () => {
  test('생성 API가 500을 돌려주면 → 폼 위에 오류 알림이 보이고 입력값이 그대로다', async ({ page, uniqueName }) => {
    await page.route('**/api/design-systems', route => route.fulfill({ status: 500, json: INTERNAL_ERROR_BODY }))
    const name = uniqueName()
    await page.goto('/')
    await brandColorInput(page).fill('#facc15')
    await nameInput(page).fill(name)
    await choiceRadio(page, '일반').click()

    await generateButton(page).click()

    await expect(formAlert(page)).toHaveText(INTERNAL_ERROR_BODY.error.message)
    await expect(page).toHaveURL('/')
    await expect(brandColorInput(page)).toHaveValue('#facc15')
    await expect(nameInput(page)).toHaveValue(name)
    await expect(choiceRadio(page, '일반')).toBeChecked()
  })
})
