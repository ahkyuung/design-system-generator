// covers: E2E-PRV-06, WEB-03
import type { TMode } from '@dsg/core'
import { MODES } from '@dsg/core'

import type { Page } from '@playwright/test'

import { expect, test } from '../_support/fixtures'
import { FINANCE_KR_INPUT, GENERAL_INPUT } from '../_support/inputs'
import { designSystemPath, previewRegion } from '../_support/selectors'

// WEB-03 "보여줄 것": shadcn 버튼(기본·보조·외곽선·위험), 카드, 입력, 표, 금융일 때 출금 화면 축소 예시
const BUTTON_NAMES = ['기본', '보조', '외곽선', '위험']

const expectCommonShowcase = async (page: Page, mode: TMode) => {
  const region = previewRegion(page, mode)
  for (const name of BUTTON_NAMES) {
    await expect.soft(region.getByRole('button', { name, exact: true })).toBeVisible()
  }
  await expect.soft(region.getByText('알림 받을 주소', { exact: true })).toBeVisible()
  await expect.soft(region.getByRole('textbox', { name: '이메일' })).toBeVisible()
  await expect.soft(region.getByRole('table', { name: '설정 예시' }).getByRole('row')).toHaveCount(3)
}

test.describe('미리보기 쇼케이스', () => {
  for (const mode of MODES) {
    test(`금융 결과의 ${mode} 미리보기 → 버튼 4종, 카드, 입력, 표, 출금 예시가 보인다`, async ({ page, createDesignSystem }) => {
      const created = await createDesignSystem(FINANCE_KR_INPUT)

      await page.goto(designSystemPath(created.id))

      await expectCommonShowcase(page, mode)
      await expect.soft(previewRegion(page, mode).getByRole('textbox', { name: '출금 금액' })).toBeVisible()
      await expect.soft(previewRegion(page, mode).getByRole('button', { name: '출금하기' })).toBeVisible()
    })
  }

  test('일반 결과 → 버튼 4종, 카드, 입력, 표는 보이고 출금 예시는 없다', async ({ page, createDesignSystem }) => {
    const created = await createDesignSystem(GENERAL_INPUT)

    await page.goto(designSystemPath(created.id))

    await expectCommonShowcase(page, 'light')
    await expect(previewRegion(page, 'light').getByRole('button', { name: '출금하기' })).toHaveCount(0)
  })
})
