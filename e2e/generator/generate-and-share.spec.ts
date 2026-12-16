// covers: E2E-GEN-10, E2E-GEN-12, WEB-02, P-02, DONE-05
import type { Page } from '@playwright/test'

import type { IDesignSystemResponse } from '../../apps/web/src/lib/api/designSystem.interface'
import { expect, test } from '../_support/fixtures'
import { DESIGN_SYSTEM_URL_PATTERN, fileTabList, generateButton, nameInput, previewRegion, reportSummary, statusRegion } from '../_support/selectors'

const generateWithDefaults = async (page: Page, name: string): Promise<IDesignSystemResponse> => {
  await page.goto('/')
  await nameInput(page).fill(name)
  const [response] = await Promise.all([
    page.waitForResponse(candidate => candidate.url().endsWith('/api/design-systems') && candidate.request().method() === 'POST'),
    generateButton(page).click(),
  ])
  return response.json()
}

test.describe('생성과 공유 URL', () => {
  test('기본값 그대로 생성하면 → URL이 /design-systems/<id>이고 id가 API 응답과 같으며, 상태 영역에 생성 완료가 보인다', async ({
    page,
    uniqueName,
  }) => {
    const created = await generateWithDefaults(page, uniqueName())

    await expect(page).toHaveURL(DESIGN_SYSTEM_URL_PATTERN)
    expect(new URL(page.url()).pathname).toBe(`/design-systems/${created.id}`)
    const passCount = created.report.checks.filter(check => check.status === 'pass').length
    await expect(statusRegion(page)).toHaveText(`생성 완료: 대비 검사 ${created.report.checks.length}개 중 ${passCount}개 통과`)
    await expect(previewRegion(page, 'light')).toBeVisible()
  })

  test('공유 URL을 새 페이지로 열면 → 리포트 요약과 파일 탭 목록이 처음 화면과 같다', async ({ page, context, uniqueName }) => {
    await generateWithDefaults(page, uniqueName())
    await expect(page).toHaveURL(DESIGN_SYSTEM_URL_PATTERN)
    const firstSummary = await reportSummary(page).textContent()
    const firstTabs = await fileTabList(page).getByRole('tab').allTextContents()

    const sharedPage = await context.newPage()
    await sharedPage.goto(page.url())

    await expect(reportSummary(sharedPage)).toHaveText(firstSummary ?? '')
    await expect(fileTabList(sharedPage).getByRole('tab')).toHaveText(firstTabs)
  })
})

test.describe('없는 공유 URL', () => {
  // 404 문서를 받으면 브라우저가 "Failed to load resource" 콘솔 오류를 남김. 일부러 여는 주소
  test.use({ allowedConsoleErrors: [/Failed to load resource: the server responded with a status of 404/] })

  test('저장된 적 없는 ID의 결과 주소를 열면 → 404 상태와 "찾을 수 없습니다" 화면이 보인다', async ({ page }) => {
    const response = await page.goto('/design-systems/0000000000000000')

    expect(response?.status()).toBe(404)
    await expect(page.getByRole('heading', { name: '찾을 수 없습니다', level: 1 })).toBeVisible()
    await expect(page.getByRole('link', { name: '생성기로 가기' })).toHaveAttribute('href', '/')
  })
})
