// covers: E2E-GEN-14, WEB-01, WEB-02
import { GENERATOR_VERSION } from '@dsg/core'

import type { Request } from '@playwright/test'

import { expect, test } from '../_support/fixtures'
import { toInputSummaryTerms, toInputSummaryValues } from '../_support/labels'
import {
  brandColorInput,
  choiceRadio,
  DESIGN_SYSTEM_URL_PATTERN,
  generateButton,
  inputSummaryTerms,
  inputSummaryValues,
  nameInput,
  priceConventionGroup,
} from '../_support/selectors'

const isCreateRequest = (request: Request) => request.url().endsWith('/api/design-systems') && request.method() === 'POST'

test.describe('화면에서 고른 값이 요청과 결과에 실림', () => {
  test('색·이름을 바꾸고 가격 관례 글로벌, 둥글기 작게로 생성하면 → POST 본문에 그 값이 실리고 결과 상단 입력 요약이 같다', async ({
    page,
    uniqueName,
  }) => {
    const name = uniqueName()
    await page.goto('/')
    await brandColorInput(page).fill('#facc15')
    await nameInput(page).fill(name)
    await priceConventionGroup(page).getByRole('radio', { name: '글로벌', exact: true }).click()
    await choiceRadio(page, '작게').click()

    const [request] = await Promise.all([page.waitForRequest(isCreateRequest), generateButton(page).click()])

    const expected = { brandColor: '#facc15', name, domain: 'finance', priceConvention: 'global', radius: 'sm' } as const
    expect(request.postDataJSON()).toEqual(expected)
    await expect(page).toHaveURL(DESIGN_SYSTEM_URL_PATTERN)
    await expect(inputSummaryTerms(page)).toHaveText(toInputSummaryTerms(expected))
    await expect(inputSummaryValues(page)).toHaveText(toInputSummaryValues(expected, GENERATOR_VERSION))
  })

  test('도메인 일반, 둥글기 크게로 생성하면 → POST 본문에 가격 관례가 없고 입력 요약에도 가격 관례 줄이 없다', async ({ page, uniqueName }) => {
    const name = uniqueName()
    await page.goto('/')
    await nameInput(page).fill(name)
    await choiceRadio(page, '일반').click()
    await choiceRadio(page, '크게').click()

    const [request] = await Promise.all([page.waitForRequest(isCreateRequest), generateButton(page).click()])

    const expected = { brandColor: '#2563eb', name, domain: 'general', radius: 'lg' } as const
    expect(request.postDataJSON()).toEqual(expected)
    await expect(page).toHaveURL(DESIGN_SYSTEM_URL_PATTERN)
    await expect(inputSummaryTerms(page)).toHaveText(toInputSummaryTerms(expected))
    await expect(inputSummaryValues(page)).toHaveText(toInputSummaryValues(expected, GENERATOR_VERSION))
  })
})
