// covers: E2E-GEN-04, INPUT-03, WEB-01
import { expect, test } from '../_support/fixtures'
import { choiceRadio, priceConventionGroup } from '../_support/selectors'

test.describe('가격 관례 선택지', () => {
  test('도메인을 일반 → 금융으로 바꾸면 → 가격 관례가 나타나고 한국이 선택돼 있다. 다시 일반이면 → DOM에서 사라진다', async ({ page }) => {
    await page.goto('/')

    await choiceRadio(page, '일반').click()
    await expect(priceConventionGroup(page)).toHaveCount(0)

    await choiceRadio(page, '금융').click()
    await expect(priceConventionGroup(page)).toBeVisible()
    await expect(priceConventionGroup(page).getByRole('radio', { name: '한국', exact: true })).toBeChecked()

    await choiceRadio(page, '일반').click()
    await expect(priceConventionGroup(page)).toHaveCount(0)
  })

  test('금융에서 글로벌을 고른 뒤 일반 → 금융으로 돌아오면 → 기본값 한국이 선택돼 있다', async ({ page }) => {
    await page.goto('/')
    await priceConventionGroup(page).getByRole('radio', { name: '글로벌', exact: true }).click()

    await choiceRadio(page, '일반').click()
    await choiceRadio(page, '금융').click()

    await expect(priceConventionGroup(page).getByRole('radio', { name: '한국', exact: true })).toBeChecked()
  })
})
