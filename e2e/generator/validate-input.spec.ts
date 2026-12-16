// covers: E2E-GEN-01, E2E-GEN-02, INPUT-01, INPUT-02, WEB-01
import { expect, test } from '../_support/fixtures'
import { brandColorInput, generateButton, nameInput } from '../_support/selectors'

// 오류 문구는 INPUT-01, INPUT-02 표 그대로
const BRAND_COLOR_ERROR = 'brandColor는 #RRGGBB 또는 #RGB 형식이어야 합니다'
const NAME_ERROR = 'name은 소문자로 시작하는 2~32자의 소문자·숫자·하이픈이어야 합니다'

test.describe('입력 검증', () => {
  test('형식이 틀린 색(#12345)으로 생성하면 → 색 필드 아래 INPUT-01 오류 문구가 보이고 요청이 나가지 않는다', async ({ page }) => {
    const requests: string[] = []
    page.on('request', request => requests.push(`${request.method()} ${new URL(request.url()).pathname}`))
    await page.goto('/')

    await brandColorInput(page).fill('#12345')
    await generateButton(page).click()

    await expect(page.getByText(BRAND_COLOR_ERROR, { exact: true })).toBeVisible()
    await expect(brandColorInput(page)).toHaveAccessibleDescription(BRAND_COLOR_ERROR)
    await expect(brandColorInput(page)).toHaveAttribute('aria-invalid', 'true')
    expect(requests).not.toContain('POST /api/design-systems')
  })

  test('규칙에 안 맞는 이름(My DS)으로 생성하면 → INPUT-02 오류 문구가 이름 입력의 설명으로 연결된다', async ({ page }) => {
    await page.goto('/')

    await nameInput(page).fill('My DS')
    await generateButton(page).click()

    await expect(nameInput(page)).toHaveAccessibleDescription(NAME_ERROR)
    await expect(page.getByText(NAME_ERROR, { exact: true })).toBeVisible()
  })
})
