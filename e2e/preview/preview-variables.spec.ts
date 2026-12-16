// covers: E2E-PRV-01, SEM-01, WEB-03
import type { Locator } from '@playwright/test'

import { fetchThemeCssVars } from '../_support/api'
import { expect, test } from '../_support/fixtures'
import { FINANCE_KR_INPUT } from '../_support/inputs'
import { designSystemPath, previewRegion } from '../_support/selectors'

const readCssVariables = (locator: Locator, names: string[]) =>
  locator.evaluate((element, variableNames) => {
    const style = getComputedStyle(element)
    return Object.fromEntries(variableNames.map(name => [name, style.getPropertyValue(`--${name}`).trim()]))
  }, names)

test.describe('미리보기 CSS 변수 범위', () => {
  test('결과 화면 → 라이트 미리보기 래퍼의 CSS 변수가 테마 토큰(light)과 같다', async ({ page, request, createDesignSystem }) => {
    const created = await createDesignSystem(FINANCE_KR_INPUT)
    const cssVars = await fetchThemeCssVars(request, created.id)
    await page.goto(designSystemPath(created.id))

    const variables = await readCssVariables(previewRegion(page, 'light'), Object.keys(cssVars.light))

    expect(variables).toEqual(cssVars.light)
  })

  test('결과 화면 → 다크 미리보기 래퍼의 CSS 변수가 테마 토큰(dark)과 같다', async ({ page, request, createDesignSystem }) => {
    const created = await createDesignSystem(FINANCE_KR_INPUT)
    const cssVars = await fetchThemeCssVars(request, created.id)
    await page.goto(designSystemPath(created.id))

    const variables = await readCssVariables(previewRegion(page, 'dark'), Object.keys(cssVars.dark))

    expect(variables).toEqual(cssVars.dark)
  })

  test('결과 화면 → 미리보기 밖(페이지 머리글, 문서 루트)의 --primary는 생성 결과와 다르다', async ({ page, request, createDesignSystem }) => {
    const created = await createDesignSystem(FINANCE_KR_INPUT)
    const cssVars = await fetchThemeCssVars(request, created.id)
    await page.goto(designSystemPath(created.id))
    await expect(previewRegion(page, 'light')).toBeVisible()

    const header = await readCssVariables(page.getByRole('banner'), ['primary'])
    const rootPrimary = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--primary').trim())

    expect(header.primary).not.toBe(cssVars.light.primary)
    expect(rootPrimary).not.toBe(cssVars.light.primary)
  })
})
