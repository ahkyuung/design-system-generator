// covers: E2E-PRV-02, SEM-02, OUT-06, WEB-03
import { expect, test } from '../_support/fixtures'
import { FINANCE_KR_INPUT, GENERAL_INPUT } from '../_support/inputs'
import { designSystemPath, priceList, statusBadgeList } from '../_support/selectors'

const STATUS_COUNT = 5
const PRICE_TEXT_PATTERNS = [/^\+.+ 상승$/, /^−.+ 하락$/, /^[^+−].* 변동 없음$/]

test.describe('도메인 컴포넌트 미리보기', () => {
  test('금융 결과 → 라이트·다크 미리보기에 상태 배지 5종과 가격 표시 3종(부호 글자·스크린리더 설명 포함)이 있다', async ({
    page,
    createDesignSystem,
  }) => {
    const created = await createDesignSystem(FINANCE_KR_INPUT)

    await page.goto(designSystemPath(created.id))

    await expect(statusBadgeList(page, 'light').getByRole('listitem')).toHaveCount(STATUS_COUNT)
    await expect(statusBadgeList(page, 'dark').getByRole('listitem')).toHaveCount(STATUS_COUNT)
    // ui/domain-components.md의 예시 문구
    await expect(statusBadgeList(page, 'light').getByText('출금 가능', { exact: true })).toBeVisible()
    await expect(statusBadgeList(page, 'light').getByText('확인 필요', { exact: true })).toBeVisible()
    await expect(priceList(page, 'light').getByRole('listitem')).toHaveText(PRICE_TEXT_PATTERNS)
    await expect(priceList(page, 'dark').getByRole('listitem')).toHaveText(PRICE_TEXT_PATTERNS)
  })

  test('일반 결과 → 상태 배지와 가격 표시가 없다', async ({ page, createDesignSystem }) => {
    const created = await createDesignSystem(GENERAL_INPUT)

    await page.goto(designSystemPath(created.id))

    await expect(page.getByRole('region', { name: '라이트 미리보기' })).toBeVisible()
    await expect(page.getByRole('list', { name: '상태 배지' })).toHaveCount(0)
    await expect(page.getByRole('list', { name: '가격 표시' })).toHaveCount(0)
  })
})
