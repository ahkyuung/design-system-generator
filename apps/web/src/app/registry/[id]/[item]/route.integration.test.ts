import { GENERATOR_MAJOR, normalizeInput } from '@dsg/core'

import { describe, expect, it } from 'vitest'

import { saveDesignSystem } from '@/server/repositories/designSystemRepository'
import { SHADCN_REGISTRY_ITEM_SCHEMA, SHADCN_REGISTRY_SCHEMA, SHADCN_SCHEMA_REFS } from '@/test/__fixtures__/shadcnSchemas'
import { callRegistryRoute, createForTest } from '@/test/integration/designSystemRoutes'
import { validateJsonSchema } from '@/test/jsonSchema'

const ITEM_FILE_NAME = /\/([a-z-]+\.json)$/

const toItemFileName = (url: string) => {
  const fileName = ITEM_FILE_NAME.exec(url)?.[1]
  if (!fileName) throw new Error(`레지스트리 URL 형식이 아닙니다: ${url}`)
  return fileName
}

describe('GET /registry/:id/:item (DONE-04, API-05, API-06)', () => {
  it('DONE-04-5: 인덱스와 모든 항목이 200이고 보관한 shadcn 스키마를 통과한다', async () => {
    const created = await createForTest({ brandColor: '#2563eb', name: 'it-registry', domain: 'finance', priceConvention: 'kr' })
    const itemFileNames = Object.values(created.registry.items).map(toItemFileName)

    const indexResponse = await callRegistryRoute(created.id, 'registry.json')
    const itemResponses = await Promise.all(itemFileNames.map(fileName => callRegistryRoute(created.id, fileName)))

    expect(itemFileNames).toEqual(['theme.json', 'rules.json', 'status-badge.json', 'price-text.json'])
    expect([indexResponse, ...itemResponses].map(response => response.status)).toEqual([200, 200, 200, 200, 200])
    expect(validateJsonSchema(SHADCN_REGISTRY_SCHEMA, await indexResponse.json(), SHADCN_SCHEMA_REFS)).toEqual([])
    for (const response of itemResponses) {
      expect(validateJsonSchema(SHADCN_REGISTRY_ITEM_SCHEMA, await response.json(), SHADCN_SCHEMA_REFS)).toEqual([])
    }
  })

  it('항목의 파일 내용이 조회 응답의 같은 파일 내용과 같다 (P-01)', async () => {
    const created = await createForTest({ brandColor: '#0ea5e9', name: 'it-registry-files', domain: 'finance' })

    const responses = await Promise.all(Object.values(created.registry.items).map(url => callRegistryRoute(created.id, toItemFileName(url))))

    const items: { files: { path: string; content: string }[] }[] = await Promise.all(responses.map(response => response.json()))
    const files = items.flatMap(item => item.files).map(file => ({ path: file.path, content: file.content }))
    expect([...files].sort((a, b) => (a.path < b.path ? -1 : 1))).toEqual(created.files)
  })

  it('레지스트리 응답은 누구나 읽을 수 있다 (API-08)', async () => {
    const created = await createForTest({ brandColor: '#0ea5e9', name: 'it-registry-cors' })

    const response = await callRegistryRoute(created.id, 'theme.json')

    expect(response.headers.get('access-control-allow-origin')).toBe('*')
  })

  it.each([
    ['general 도메인의 컴포넌트 항목', 'status-badge.json'],
    ['모르는 항목', 'unknown.json'],
  ])('%s이면 404 NOT_FOUND다', async (_label, item) => {
    const created = await createForTest({ brandColor: '#f97316', name: 'it-registry-general' })

    const response = await callRegistryRoute(created.id, item)

    expect(response.status).toBe(404)
    expect((await response.json()).error.code).toBe('NOT_FOUND')
  })

  it('없는 id면 404 NOT_FOUND다', async () => {
    const response = await callRegistryRoute('eeeeeeeeeeeeeeee', 'registry.json')

    expect(response.status).toBe(404)
  })

  it('저장된 생성기 주 버전이 지금과 다르면 409 GENERATOR_VERSION_MISMATCH다 (API-04)', async () => {
    const id = '00000000000000bb'
    await saveDesignSystem({ id, input: normalizeInput({ brandColor: '#111111', name: 'it-registry-old' }), generatorMajor: GENERATOR_MAJOR - 1 })

    const responses = await Promise.all([callRegistryRoute(id, 'registry.json'), callRegistryRoute(id, 'theme.json')])

    for (const response of responses) {
      expect(response.status).toBe(409)
      expect(await response.json()).toEqual({
        error: {
          code: 'GENERATOR_VERSION_MISMATCH',
          message: '이 디자인 시스템은 이전 생성기 버전으로 만들어졌습니다. 같은 입력으로 다시 생성하세요',
        },
      })
    }
  })
})
