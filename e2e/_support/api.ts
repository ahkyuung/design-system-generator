import type { IRegistryItem, TMode } from '@dsg/core'
import { CORE_TOKEN_NAMES } from '@dsg/core'

import type { APIRequestContext } from '@playwright/test'

import { expect } from './fixtures'

export const fetchRegistryItem = async (request: APIRequestContext, id: string, slug: string): Promise<IRegistryItem> => {
  const response = await request.get(`/registry/${id}/${slug}.json`)
  expect(response.status()).toBe(200)
  return response.json()
}

export const fetchThemeCssVars = async (request: APIRequestContext, id: string): Promise<Record<TMode, Record<string, string>>> => {
  const theme = await fetchRegistryItem(request, id, 'theme')
  const light = theme.cssVars?.light ?? {}
  const dark = theme.cssVars?.dark ?? {}
  expect(Object.keys(light), '테마 항목의 light cssVars').toEqual(expect.arrayContaining([...CORE_TOKEN_NAMES]))
  expect(Object.keys(dark), '테마 항목의 dark cssVars').toEqual(expect.arrayContaining([...CORE_TOKEN_NAMES]))
  return { light, dark }
}
