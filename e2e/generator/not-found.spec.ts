// covers: E2E-GEN-17, WEB-02
import { expect, test } from '../_support/fixtures'

// 404 문서를 받으면 브라우저가 "Failed to load resource" 콘솔 오류를 남김. 일부러 여는 주소
test.use({ allowedConsoleErrors: [/Failed to load resource: the server responded with a status of 404/] })

test.describe('없는 결과 주소', () => {
  test('저장된 적 없는 ID의 결과 주소를 열면 → 404 상태와 "찾을 수 없습니다" 화면이 보인다', async ({ page }) => {
    const response = await page.goto('/design-systems/0000000000000000')

    expect(response?.status()).toBe(404)
    await expect(page.getByRole('heading', { name: '찾을 수 없습니다', level: 1 })).toBeVisible()
    await expect(page.getByRole('link', { name: '생성기로 가기' })).toHaveAttribute('href', '/')
  })
})
