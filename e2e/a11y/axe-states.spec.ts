// covers: E2E-A11Y-01, WEB-08, P-03
import { expectNoA11yViolations } from '../_support/a11y'
import { expect, test } from '../_support/fixtures'
import { FINANCE_KR_INPUT } from '../_support/inputs'
import { brandColorInput, designSystemPath, generateButton, nameInput, previewRegion } from '../_support/selectors'

test.describe('화면 상태별 axe', () => {
  test('첫 화면(입력 폼) → axe 위반 0', async ({ page }) => {
    await page.goto('/')
    await expect(generateButton(page)).toBeVisible()

    await expectNoA11yViolations(page, { label: '첫 화면' })
  })

  test('입력 오류가 보이는 상태 → axe 위반 0', async ({ page }) => {
    await page.goto('/')
    await brandColorInput(page).fill('#12345')
    await nameInput(page).fill('My DS')
    await generateButton(page).click()
    await expect(brandColorInput(page)).toHaveAttribute('aria-invalid', 'true')
    await expect(nameInput(page)).toHaveAttribute('aria-invalid', 'true')

    await expectNoA11yViolations(page, { label: '입력 오류' })
  })

  test('결과 화면의 라이트 미리보기 영역 → axe 위반 0', async ({ page, createDesignSystem }) => {
    const created = await createDesignSystem(FINANCE_KR_INPUT)
    await page.goto(designSystemPath(created.id))
    await expect(previewRegion(page, 'light')).toBeVisible()

    await expectNoA11yViolations(page, { include: previewRegion(page, 'light'), label: '라이트 미리보기' })
  })

  test('결과 화면의 다크 미리보기 영역 → axe 위반 0', async ({ page, createDesignSystem }) => {
    const created = await createDesignSystem(FINANCE_KR_INPUT)
    await page.goto(designSystemPath(created.id))
    await expect(previewRegion(page, 'dark')).toBeVisible()

    await expectNoA11yViolations(page, { include: previewRegion(page, 'dark'), label: '다크 미리보기' })
  })

  test('앱 테마가 다크(prefers-color-scheme: dark)인 결과 화면 전체 → axe 위반 0', async ({ page, createDesignSystem }) => {
    const created = await createDesignSystem(FINANCE_KR_INPUT)
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto(designSystemPath(created.id))
    await expect(previewRegion(page, 'light')).toBeVisible()
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe('dark')

    await expectNoA11yViolations(page, { label: '앱 다크 테마 결과 화면' })
  })
})
