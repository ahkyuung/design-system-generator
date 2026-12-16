// covers: E2E-GEN-15, WEB-02
import { expect, test } from '../_support/fixtures'
import { toInputSummaryTerms, toInputSummaryValues } from '../_support/labels'
import {
  brandColorInput,
  choiceRadio,
  designSystemPath,
  inputSummaryTerms,
  inputSummaryValues,
  nameInput,
  priceConventionGroup,
} from '../_support/selectors'

test.describe('공유 주소의 입력', () => {
  test('금융·글로벌·크게로 만든 결과 주소를 열면 → 입력 폼이 그 입력으로 채워지고 입력 요약이 API 응답과 같다', async ({
    page,
    createDesignSystem,
  }) => {
    const created = await createDesignSystem({ brandColor: '#facc15', domain: 'finance', priceConvention: 'global', radius: 'lg' })

    await page.goto(designSystemPath(created.id))

    await expect(brandColorInput(page)).toHaveValue(created.input.brandColor)
    await expect(nameInput(page)).toHaveValue(created.input.name)
    await expect(choiceRadio(page, '금융')).toBeChecked()
    await expect(priceConventionGroup(page).getByRole('radio', { name: '글로벌', exact: true })).toBeChecked()
    await expect(choiceRadio(page, '크게')).toBeChecked()
    await expect(inputSummaryTerms(page)).toHaveText(toInputSummaryTerms(created.input))
    await expect(inputSummaryValues(page)).toHaveText(toInputSummaryValues(created.input, created.generatorVersion))
  })

  test('일반·없음으로 만든 결과 주소를 열면 → 도메인 일반이 선택되고 가격 관례 선택지와 요약 줄이 없다', async ({ page, createDesignSystem }) => {
    const created = await createDesignSystem({ brandColor: '#0ea5e9', domain: 'general', radius: 'none' })

    await page.goto(designSystemPath(created.id))

    await expect(brandColorInput(page)).toHaveValue('#0ea5e9')
    await expect(choiceRadio(page, '일반')).toBeChecked()
    await expect(choiceRadio(page, '없음')).toBeChecked()
    await expect(priceConventionGroup(page)).toHaveCount(0)
    await expect(inputSummaryValues(page)).toHaveText(toInputSummaryValues(created.input, created.generatorVersion))
  })
})
