import { createDesignSystemId, GENERATOR_VERSION, generate, normalizeInput } from '@dsg/core'

import { sql } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'

import type { IDesignSystemResponse } from '@/lib/api/designSystem.interface'
import { getDb } from '@/server/db/client'
import { sha256Hex } from '@/server/hash'
import { findDesignSystem } from '@/server/repositories/designSystemRepository'
import { callCreateRoute } from '@/test/integration/designSystemRoutes'
import { TEST_ALLOWED_ORIGIN, TEST_FOREIGN_ORIGIN, TEST_SITE_URL } from '@/test/testEnv'

const countRowsNamed = async (name: string): Promise<number> => {
  const result = await getDb().execute<{ count: number }>(sql`SELECT count(*)::int AS count FROM design_systems WHERE input->>'name' = ${name}`)
  return result.rows[0]?.count ?? -1
}

// 테스트마다 다른 name을 써서 서로의 행을 건드리지 않음. DB는 실행마다 새로 만듦

describe('POST /api/design-systems (DONE-04, API-01~03)', () => {
  it('DONE-04-1: 올바른 입력으로 생성하면 201과 id·결과물을 돌려준다', async () => {
    const input = { brandColor: '#2563EB', name: 'it-create', domain: 'finance', priceConvention: 'kr' }

    const response = await callCreateRoute(input)

    const body: IDesignSystemResponse = await response.json()
    const expected = generate(input)
    expect(response.status).toBe(201)
    expect(body.id).toMatch(/^[0-9a-f]{16}$/)
    expect(body.id).toBe(await createDesignSystemId(normalizeInput(input), sha256Hex))
    expect(body.generatorVersion).toBe(GENERATOR_VERSION)
    expect(body.input).toEqual(expected.input)
    expect(body.report).toEqual(expected.report)
    expect(body.files).toEqual(expected.files)
    expect(body.registry).toEqual({
      index: `${TEST_SITE_URL}/registry/${body.id}/registry.json`,
      items: {
        theme: `${TEST_SITE_URL}/registry/${body.id}/theme.json`,
        rules: `${TEST_SITE_URL}/registry/${body.id}/rules.json`,
        'status-badge': `${TEST_SITE_URL}/registry/${body.id}/status-badge.json`,
        'price-text': `${TEST_SITE_URL}/registry/${body.id}/price-text.json`,
      },
    })
  })

  it('DONE-04-2: 같은 내용을 키 순서만 바꿔 다시 요청하면 200과 같은 id를 돌려준다', async () => {
    const input = { brandColor: '#2563eb', name: 'it-reorder', domain: 'finance', priceConvention: 'global', radius: 'lg' }
    const reordered = { radius: 'lg', priceConvention: 'global', domain: 'finance', name: 'it-reorder', brandColor: '#2563eb' }
    const first = await callCreateRoute(input)

    const second = await callCreateRoute(reordered)

    const firstBody: IDesignSystemResponse = await first.json()
    const secondBody: IDesignSystemResponse = await second.json()
    expect(first.status).toBe(201)
    expect(second.status).toBe(200)
    expect(secondBody.id).toBe(firstBody.id)
    expect(secondBody).toEqual(firstBody)
  })

  it('DONE-04-3: 색 형식이 틀리면 400과 어떤 필드가 왜 틀렸는지 돌려주고 저장하지 않는다', async () => {
    const response = await callCreateRoute({ brandColor: '#12345', name: 'it-invalid' })

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({
      error: {
        code: 'INVALID_INPUT',
        message: '입력값이 올바르지 않습니다',
        issues: [{ path: 'brandColor', message: 'brandColor는 #RRGGBB 또는 #RGB 형식이어야 합니다' }],
      },
    })
    expect(await countRowsNamed('it-invalid')).toBe(0)
  })

  it('입력과 생성기 주 버전만 저장하고 결과물은 저장하지 않는다 (P-02, API-03)', async () => {
    const input = { brandColor: '#abc', name: 'it-stored' }

    const body: IDesignSystemResponse = await (await callCreateRoute(input)).json()

    const stored = await findDesignSystem(body.id)
    expect(stored?.input).toEqual({ brandColor: '#aabbcc', name: 'it-stored', domain: 'general', radius: 'md' })
    expect(stored?.generatorMajor).toBe(1)
  })

  it('저장 테이블에는 id·입력·생성기 주 버전·생성 시각 열만 있다. 결과물·IP·User-Agent 열이 없다 (P-02, API-03)', async () => {
    const result = await getDb().execute<{ column_name: string }>(
      sql`SELECT column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'design_systems' ORDER BY column_name`
    )

    expect(result.rows.map(row => row.column_name)).toEqual(['created_at', 'generator_major', 'id', 'input'])
  })

  it('저장된 행 전체를 읽어도 입력 JSON 밖의 값이 없다 (P-02)', async () => {
    const body: IDesignSystemResponse = await (await callCreateRoute({ brandColor: '#123456', name: 'it-stored-row' })).json()

    const result = await getDb().execute<Record<string, unknown>>(sql`SELECT * FROM design_systems WHERE id = ${body.id}`)

    expect(result.rows).toHaveLength(1)
    expect(Object.keys(result.rows[0] ?? {}).sort()).toEqual(['created_at', 'generator_major', 'id', 'input'])
    expect(result.rows[0]?.input).toEqual({ brandColor: '#123456', name: 'it-stored-row', domain: 'general', radius: 'md' })
  })

  it('허용 출처의 요청은 저장하고 그 출처의 CORS 헤더를 붙인다 (API-08)', async () => {
    const response = await callCreateRoute({ brandColor: '#16a34a', name: 'it-origin' }, { origin: TEST_ALLOWED_ORIGIN })

    expect(response.status).toBe(201)
    expect(response.headers.get('access-control-allow-origin')).toBe(TEST_ALLOWED_ORIGIN)
  })

  it('허용 목록 밖 출처의 요청은 403이고 저장하지 않는다 (API-08)', async () => {
    const input = { brandColor: '#16a34a', name: 'it-foreign' }

    const response = await callCreateRoute(input, { origin: TEST_FOREIGN_ORIGIN })

    expect(response.status).toBe(403)
    expect(await findDesignSystem(await createDesignSystemId(normalizeInput(input), sha256Hex))).toBeNull()
  })
})
