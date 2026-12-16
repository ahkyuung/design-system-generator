// covers: E2E-EXP-01, E2E-EXP-02, OUT-01, WEB-06
import { generate } from '@dsg/core'

import { expect, test } from '../_support/fixtures'
import { FINANCE_KR_INPUT, GENERAL_INPUT } from '../_support/inputs'
import { designSystemPath, fileCopyButton, fileTab, fileTabList } from '../_support/selectors'

// 이 폴더의 모든 스펙은 클립보드 권한을 줌
test.use({ permissions: ['clipboard-read', 'clipboard-write'] })

const FINANCE_FILE_PATHS = generate({ ...FINANCE_KR_INPUT, name: 'path-list' }).files.map(file => file.path)

test.describe('결과물 파일 탭', () => {
  test('금융 결과 → 파일 탭 이름과 순서가 API 응답 files[].path와 같다', async ({ page, createDesignSystem }) => {
    const created = await createDesignSystem(FINANCE_KR_INPUT)

    await page.goto(designSystemPath(created.id))

    await expect(fileTabList(page).getByRole('tab')).toHaveText(created.files.map(file => file.path))
  })

  test('일반 결과 → 파일 탭이 API 응답과 같고 컴포넌트 파일 탭이 없다', async ({ page, createDesignSystem }) => {
    const created = await createDesignSystem(GENERAL_INPUT)

    await page.goto(designSystemPath(created.id))

    await expect(fileTabList(page).getByRole('tab')).toHaveText(created.files.map(file => file.path))
    await expect(fileTab(page, 'src/components/domain/status-badge.tsx')).toHaveCount(0)
    await expect(fileTab(page, 'src/components/domain/price-text.tsx')).toHaveCount(0)
  })
})

test.describe('파일 복사', () => {
  for (const path of FINANCE_FILE_PATHS) {
    test(`${path} 탭에서 복사하면 → 클립보드가 API 응답 내용과 바이트 단위로 같고 "복사됨"이 알려진다`, async ({ page, createDesignSystem }) => {
      const created = await createDesignSystem(FINANCE_KR_INPUT)
      const expected = created.files.find(file => file.path === path)
      await page.goto(designSystemPath(created.id))

      await fileTab(page, path).click()
      await fileCopyButton(page, path).click()

      await expect(page.getByText(`복사됨: ${path}`, { exact: true })).toBeVisible()
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(expected?.content)
    })
  }
})
