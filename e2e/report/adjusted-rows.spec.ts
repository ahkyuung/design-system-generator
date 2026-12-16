// covers: E2E-RPT-03, CON-03, CON-05, WEB-05
import { expect, test } from '../_support/fixtures'
import { ADJUSTING_INPUT } from '../_support/inputs'
import { toReportOrder } from '../_support/report'
import { designSystemPath, reportTable } from '../_support/selectors'

test.describe('보정 표시', () => {
  test('보정이 일어나는 입력 → 보정 행에 "토큰: from → to"가 API 응답 값으로 보인다', async ({ page, createDesignSystem }) => {
    const created = await createDesignSystem(ADJUSTING_INPUT)
    const expectedAdjustments = toReportOrder(created.report.checks)
      .filter(check => check.status === 'adjusted')
      .map(check => `${check.adjustedToken}: ${check.from} → ${check.to}`)

    await page.goto(designSystemPath(created.id))

    // 입력이 보정을 일으킨다는 전제(core 단위 테스트가 확인)가 깨지면 여기서 드러난다
    expect(expectedAdjustments.length).toBeGreaterThan(0)
    await expect(reportTable(page).getByRole('cell', { name: / → / })).toHaveText(expectedAdjustments)
  })
})
