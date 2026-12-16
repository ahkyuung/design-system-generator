// covers: E2E-GEN-16, WEB-02, API-04

import { GENERATOR_MAJOR } from '@dsg/core'

import { createHash } from 'node:crypto'
import type { Response } from '@playwright/test'

import type { IDesignSystemResponse } from '../../apps/web/src/lib/api/designSystem.interface'
import { insertDesignSystemRow } from '../_support/db'
import { expect, test } from '../_support/fixtures'
import { toInputSummaryValues } from '../_support/labels'
import {
  brandColorInput,
  choiceRadio,
  designSystemPath,
  generateButton,
  inputSummaryValues,
  nameInput,
  previewRegion,
  priceConventionGroup,
} from '../_support/selectors'

const isCreateResponse = (response: Response) => response.url().endsWith('/api/design-systems') && response.request().method() === 'POST'

// API-04의 409 문구 그대로
const VERSION_MISMATCH_MESSAGE = '이 디자인 시스템은 이전 생성기 버전으로 만들어졌습니다. 같은 입력으로 다시 생성하세요'

test.describe('이전 생성기 버전의 결과 주소', () => {
  test('이전 주 버전으로 저장된 결과 주소를 열면 → 409 전용 안내와 저장된 입력이 보이고, 그대로 생성하면 새 결과 주소로 간다', async ({
    page,
    uniqueName,
  }) => {
    const name = uniqueName()
    // 주 버전이 다르면 ID 규칙(API-02)도 다르다. 이 테스트만 쓰는 16자 ID를 이름에서 만든다
    const id = createHash('sha256').update(name).digest('hex').slice(0, 16)
    const input = { brandColor: '#16a34a', name, domain: 'finance', priceConvention: 'global', radius: 'sm' } as const
    const outdatedMajor = GENERATOR_MAJOR - 1
    await insertDesignSystemRow({ id, input, generatorMajor: outdatedMajor })

    await page.goto(designSystemPath(id))

    await expect(page.getByRole('heading', { name: '이전 버전의 생성기로 만든 결과', level: 2 })).toBeVisible()
    await expect(page.getByText(VERSION_MISMATCH_MESSAGE, { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: '다시 시도' })).toHaveCount(0)
    await expect(inputSummaryValues(page)).toHaveText(toInputSummaryValues(input, `이전 주 버전 ${outdatedMajor}`))
    await expect(brandColorInput(page)).toHaveValue(input.brandColor)
    await expect(nameInput(page)).toHaveValue(name)
    await expect(priceConventionGroup(page).getByRole('radio', { name: '글로벌', exact: true })).toBeChecked()
    await expect(choiceRadio(page, '작게')).toBeChecked()

    const [response] = await Promise.all([page.waitForResponse(isCreateResponse), generateButton(page).click()])

    const created: IDesignSystemResponse = await response.json()
    expect(created.id).not.toBe(id)
    await expect(page).toHaveURL(new RegExp(`${designSystemPath(created.id)}$`))
    await expect(previewRegion(page, 'light')).toBeVisible()
  })
})
