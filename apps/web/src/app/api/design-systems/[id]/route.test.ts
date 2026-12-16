import { describe, expect, it } from 'vitest'

import { GET } from './route'

describe('GET /api/design-systems/:id — DB 전 단계 (API-04, API-08)', () => {
  it('id가 16자 16진수가 아니면 400 INVALID_INPUT이고 누구나 읽을 수 있다', async () => {
    const response = await GET(new Request('http://localhost:3100/api/design-systems/not-an-id'), { params: Promise.resolve({ id: 'not-an-id' }) })

    expect(response.status).toBe(400)
    expect((await response.json()).error.code).toBe('INVALID_INPUT')
    expect(response.headers.get('access-control-allow-origin')).toBe('*')
  })
})
