// covers: E2E-RPT-01, E2E-RPT-02, E2E-RPT-04, CON-05, WEB-05, P-03
import type { Page } from '@playwright/test'

import { expect, test } from '../_support/fixtures'
import { FINANCE_KR_INPUT } from '../_support/inputs'
import { CHECK_STATUS_TEXT, toReportOrder, toReportSummary } from '../_support/report'
import { designSystemPath, reportSummary, reportTable } from '../_support/selectors'

const dataRows = (page: Page) =>
  reportTable(page)
    .getByRole('row')
    .filter({ has: page.getByRole('cell') })
const resultCells = (page: Page) => reportTable(page).getByRole('cell', { name: /^(통과|보정|경고|실패)$/ })

test.describe('대비 리포트 표', () => {
  test('결과 화면 → 데이터 행 수가 API 응답 검사 수와 같고 요약 문구 숫자가 일치한다', async ({ page, createDesignSystem }) => {
    const created = await createDesignSystem(FINANCE_KR_INPUT)

    await page.goto(designSystemPath(created.id))

    await expect(dataRows(page)).toHaveCount(created.report.checks.length)
    await expect(reportSummary(page)).toHaveText(toReportSummary(created.report.checks))
  })

  test('결과 화면 → 결과 칸 순서가 실패 → 경고 → 보정 → 통과다', async ({ page, createDesignSystem }) => {
    const created = await createDesignSystem(FINANCE_KR_INPUT)

    await page.goto(designSystemPath(created.id))

    // 순서 자체가 단언 대상이다. 결과 칸 전체를 화면 순서대로 API 응답을 WEB-05 순서로 늘어놓은 것과 비교한다
    await expect(resultCells(page)).toHaveText(toReportOrder(created.report.checks).map(check => CHECK_STATUS_TEXT[check.status]))
  })

  test('결과 화면 → 모든 행의 결과 칸에 글자가 있다(색·아이콘만으로 표시하지 않는다)', async ({ page, createDesignSystem }) => {
    const created = await createDesignSystem(FINANCE_KR_INPUT)

    await page.goto(designSystemPath(created.id))

    await expect(dataRows(page)).toHaveCount(created.report.checks.length)
    await expect(resultCells(page)).toHaveCount(created.report.checks.length)
  })
})
