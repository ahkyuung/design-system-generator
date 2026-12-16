// covers: E2E-EXP-03, API-05, WEB-06
import { REGISTRY_ITEM_SLUGS } from '@dsg/core'

import { expect, test } from '../_support/fixtures'
import { FINANCE_KR_INPUT } from '../_support/inputs'
import { designSystemPath, installCopyButton, installCopyButtons } from '../_support/selectors'

// 이 폴더의 모든 스펙은 클립보드 권한을 줌
test.use({ permissions: ['clipboard-read', 'clipboard-write'] })

test.describe('설치 명령', () => {
  test('금융 결과 → 설치 명령 복사 버튼이 API 응답의 레지스트리 항목 수만큼 있다', async ({ page, createDesignSystem }) => {
    const created = await createDesignSystem(FINANCE_KR_INPUT)

    await page.goto(designSystemPath(created.id))

    await expect(installCopyButtons(page)).toHaveCount(Object.keys(created.registry.items).length)
  })

  for (const slug of REGISTRY_ITEM_SLUGS) {
    test(`${slug} 설치 명령을 복사하면 → "npx shadcn@latest add <사이트 주소>/registry/<id>/${slug}.json"이 클립보드에 있다`, async ({
      page,
      baseURL,
      createDesignSystem,
    }) => {
      const created = await createDesignSystem(FINANCE_KR_INPUT)
      await page.goto(designSystemPath(created.id))

      await installCopyButton(page, slug).click()

      await expect(page.getByText(`복사됨: ${slug} 설치 명령`, { exact: true })).toBeVisible()
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`npx shadcn@latest add ${baseURL}/registry/${created.id}/${slug}.json`)
    })
  }
})
