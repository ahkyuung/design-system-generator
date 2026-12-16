import { GENERATOR_MAJOR, normalizeInput } from '@dsg/core'

import { describe, expect, it } from 'vitest'

import type { IDesignSystemResponse } from '@/lib/api/designSystem.interface'
import { saveDesignSystem } from '@/server/repositories/designSystemRepository'
import { callReadRoute, createForTest } from '@/test/integration/designSystemRoutes'

describe('GET /api/design-systems/:id (DONE-04, API-04)', () => {
  it('있는 id면 200과 생성 응답과 같은 본문을 누구나 읽을 수 있게 돌려준다', async () => {
    const created = await createForTest({ brandColor: '#7c3aed', name: 'it-read', domain: 'finance' })

    const response = await callReadRoute(created.id)

    const body: IDesignSystemResponse = await response.json()
    expect(response.status).toBe(200)
    expect(body).toEqual(created)
    expect(response.headers.get('access-control-allow-origin')).toBe('*')
  })

  it('DONE-04-4: 없는 id를 조회하면 404 NOT_FOUND다', async () => {
    const response = await callReadRoute('ffffffffffffffff')

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: { code: 'NOT_FOUND', message: '디자인 시스템을 찾을 수 없습니다' } })
    expect(response.headers.get('access-control-allow-origin')).toBe('*')
  })

  it('저장된 생성기 주 버전이 지금과 다르면 409 GENERATOR_VERSION_MISMATCH다', async () => {
    const id = '00000000000000aa'
    await saveDesignSystem({ id, input: normalizeInput({ brandColor: '#000000', name: 'it-old' }), generatorMajor: GENERATOR_MAJOR - 1 })

    const response = await callReadRoute(id)

    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({
      error: {
        code: 'GENERATOR_VERSION_MISMATCH',
        message: '이 디자인 시스템은 이전 생성기 버전으로 만들어졌습니다. 같은 입력으로 다시 생성하세요',
      },
    })
  })
})
