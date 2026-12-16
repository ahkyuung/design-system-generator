// covers: E2E-GEN-03, INPUT-01, WEB-01
import { expect, test } from '../_support/fixtures'
import { brandColorInput, brandColorPicker } from '../_support/selectors'

// 붙여 넣기 정규화는 실제 클립보드 붙여 넣기로 재현함. 이 파일만 클립보드 권한을 줌
test.use({ permissions: ['clipboard-read', 'clipboard-write'] })

test.describe('브랜드 색 붙여 넣기', () => {
  test('" 2563eb "를 붙여 넣으면 → 입력값이 "#2563eb"로 정리되고 색 선택기도 같은 값이다', async ({ page }) => {
    await page.goto('/')
    await page.evaluate(() => navigator.clipboard.writeText(' 2563eb '))

    await brandColorInput(page).fill('')
    await brandColorInput(page).press('ControlOrMeta+V')

    await expect(brandColorInput(page)).toHaveValue('#2563eb')
    await expect(brandColorPicker(page)).toHaveValue('#2563eb')
  })
})
