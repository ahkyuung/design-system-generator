// covers: E2E-EXP-04, OUT-02, WEB-06
import { expect, test } from '../_support/fixtures'
import { FINANCE_KR_INPUT, GENERAL_INPUT } from '../_support/inputs'
import { designSystemPath, manualInstallGuide, themeImportExample } from '../_support/selectors'

// 이 폴더의 모든 스펙은 클립보드 권한을 줌
test.use({ permissions: ['clipboard-read', 'clipboard-write'] })

test.describe('직접 복사 설치 안내', () => {
  test('금융 결과 → src/app/globals.css 기준 theme.css 연결 줄, 컴포넌트 의존성, 검사 명령이 보인다', async ({ page, createDesignSystem }) => {
    const created = await createDesignSystem(FINANCE_KR_INPUT)

    await page.goto(designSystemPath(created.id))

    const guide = manualInstallGuide(page)
    await expect(themeImportExample(page)).toBeVisible()
    expect(await themeImportExample(page).textContent()).toBe('@import "tailwindcss";\n@import "../styles/theme.css";')
    await expect(guide.getByText('src/app/globals.css', { exact: true })).toBeVisible()
    await expect(guide.getByText('class-variance-authority', { exact: true })).toBeVisible()
    await expect(guide.getByText('node scripts/check-design-rules.mjs', { exact: true })).toBeVisible()
  })

  test('일반 결과 → 연결 줄은 보이고 도메인 컴포넌트 의존성 안내는 없다', async ({ page, createDesignSystem }) => {
    const created = await createDesignSystem(GENERAL_INPUT)

    await page.goto(designSystemPath(created.id))

    await expect(themeImportExample(page)).toBeVisible()
    await expect(manualInstallGuide(page).getByText('class-variance-authority', { exact: true })).toHaveCount(0)
  })
})
