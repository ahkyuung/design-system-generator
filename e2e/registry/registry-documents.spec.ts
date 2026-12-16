// covers: E2E-REG-01, E2E-REG-02, E2E-REG-03, E2E-REG-04, API-05, API-06, API-08, P-01, DONE-04
import type { IRegistry, IRegistryItem } from '@dsg/core'
import { generate, toRegistryItems } from '@dsg/core'

import { toRegistryBaseUrl } from '../../apps/web/src/lib/api/registryUrl'
import { expect, test } from '../_support/fixtures'
import { FINANCE_KR_INPUT, GENERAL_INPUT } from '../_support/inputs'
import { validateRegistryIndex, validateRegistryItem } from '../_support/schema'

// 화면이 필요 없어 request 픽스처만 씀

test.describe('레지스트리 인덱스', () => {
  test('금융 결과의 registry.json → 200이고 core가 같은 입력으로 만든 인덱스와 같다(컴포넌트 2개 포함)', async ({
    request,
    baseURL,
    createDesignSystem,
  }) => {
    const created = await createDesignSystem(FINANCE_KR_INPUT)
    const expected = toRegistryItems(generate(created.input), toRegistryBaseUrl(baseURL ?? '', created.id)).index

    const response = await request.get(`/registry/${created.id}/registry.json`)

    expect(response.status()).toBe(200)
    const index: IRegistry = await response.json()
    expect(index).toEqual(expected)
    expect(index.items.map(item => item.name)).toEqual(
      expect.arrayContaining([`${created.input.name}-status-badge`, `${created.input.name}-price-text`])
    )
  })

  test('일반 결과의 registry.json → 200이고 컴포넌트 항목이 없다', async ({ request, baseURL, createDesignSystem }) => {
    const created = await createDesignSystem(GENERAL_INPUT)
    const expected = toRegistryItems(generate(created.input), toRegistryBaseUrl(baseURL ?? '', created.id)).index

    const response = await request.get(`/registry/${created.id}/registry.json`)

    expect(response.status()).toBe(200)
    const index: IRegistry = await response.json()
    expect(index).toEqual(expected)
    expect(index.items.map(item => item.type)).not.toContain('registry:component')
  })
})

test.describe('레지스트리 항목', () => {
  test('금융 결과 → 인덱스와 각 항목 JSON이 보관한 shadcn 스키마를 통과한다', async ({ request, createDesignSystem }) => {
    const created = await createDesignSystem(FINANCE_KR_INPUT)
    const items = await Promise.all(Object.values(created.registry.items).map(async url => (await request.get(url)).json()))
    const index = await (await request.get(created.registry.index)).json()

    expect(validateRegistryIndex(index)).toEqual([])
    expect(items.map(item => validateRegistryItem(item))).toEqual(items.map(() => []))
  })

  test('금융 결과 → 항목 안 파일 내용이 조회 API 응답의 같은 경로 파일 내용과 같다', async ({ request, createDesignSystem }) => {
    const created = await createDesignSystem(FINANCE_KR_INPUT)
    const lookup = await (await request.get(`/api/design-systems/${created.id}`)).json()
    const items: IRegistryItem[] = await Promise.all(Object.values(created.registry.items).map(async url => (await request.get(url)).json()))
    const itemFiles = items.flatMap(item => (item.files ?? []).map(file => ({ path: file.path, content: file.content })))
    const lookupFiles = new Map<string, string>(lookup.files.map((file: { path: string; content: string }) => [file.path, file.content]))

    expect(itemFiles.length).toBeGreaterThan(0)
    expect(itemFiles).toEqual(itemFiles.map(file => ({ path: file.path, content: lookupFiles.get(file.path) })))
  })

  test('조회 API와 레지스트리 응답 → Access-Control-Allow-Origin: *', async ({ request, createDesignSystem }) => {
    const created = await createDesignSystem(FINANCE_KR_INPUT)
    const urls = [`/api/design-systems/${created.id}`, created.registry.index, ...Object.values(created.registry.items)]

    const responses = await Promise.all(urls.map(url => request.get(url)))

    expect(responses.map(response => response.headers()['access-control-allow-origin'])).toEqual(urls.map(() => '*'))
  })
})
