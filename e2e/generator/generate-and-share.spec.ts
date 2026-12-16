// covers: E2E-GEN-10, E2E-GEN-12, WEB-02, P-02, DONE-05
import type { Page } from '@playwright/test'

import type { IDesignSystemResponse } from '../../apps/web/src/lib/api/designSystem.interface'
import { expect, test } from '../_support/fixtures'
import { toReportSummary } from '../_support/report'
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
  test('기본값 그대로 생성하면 → URL이 /design-systems/<id>이고 id가 API 응답과 같으며, 상태 영역에 통과·보정·경고·실패 수와 함께 생성 완료가 보인다', async ({
    page,
    uniqueName,
  }) => {
    const created = await generateWithDefaults(page, uniqueName())

    await expect(page).toHaveURL(DESIGN_SYSTEM_URL_PATTERN)
    expect(new URL(page.url()).pathname).toBe(`/design-systems/${created.id}`)
    // 문구 형식은 WEB-02(리포트 요약과 같은 형식, WEB-05), 숫자는 API 응답 리포트에서 센 값
    await expect(statusRegion(page)).toHaveText(`생성 완료: 대비 검사 ${toReportSummary(created.report.checks)}`)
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
