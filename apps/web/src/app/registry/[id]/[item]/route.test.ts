import { describe, expect, it } from 'vitest'

import { GET } from './route'

describe('GET /registry/:id/:item — DB 전 단계 (API-05, API-08)', () => {
  it('id가 16자 16진수가 아니면 400 INVALID_INPUT이고 누구나 읽을 수 있다', async () => {
    const params = Promise.resolve({ id: 'ABC', item: 'theme.json' })

    const response = await GET(new Request('http://localhost:3100/registry/ABC/theme.json'), { params })

    expect(response.status).toBe(400)
    expect((await response.json()).error.code).toBe('INVALID_INPUT')
    expect(response.headers.get('access-control-allow-origin')).toBe('*')
  })
})
