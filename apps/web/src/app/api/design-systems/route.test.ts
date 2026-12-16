import { describe, expect, it } from 'vitest'

import { TEST_ALLOWED_ORIGIN, TEST_FOREIGN_ORIGIN } from '@/test/testEnv'

import { OPTIONS, POST } from './route'

const VALID_INPUT = { brandColor: '#2563eb', name: 'acme-bank', domain: 'finance' }

const toPostRequest = (body: string, headers: Record<string, string> = {}) =>
  new Request('http://localhost:3100/api/design-systems', { method: 'POST', body, headers: { 'content-type': 'application/json', ...headers } })

describe('POST /api/design-systems — DB 전 단계 (API-01, API-08, API-09)', () => {
  it('허용 목록 밖 출처면 403 FORBIDDEN_ORIGIN이고 CORS 허용 헤더가 없다', async () => {
    const response = await POST(toPostRequest(JSON.stringify(VALID_INPUT), { origin: TEST_FOREIGN_ORIGIN }))

    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: { code: 'FORBIDDEN_ORIGIN', message: '허용되지 않은 출처의 요청입니다' } })
    expect(response.headers.get('access-control-allow-origin')).toBeNull()
  })

  it('본문이 2KB를 넘으면 413 PAYLOAD_TOO_LARGE다', async () => {
    const body = JSON.stringify({ ...VALID_INPUT, pad: 'x'.repeat(2048) })

    const response = await POST(toPostRequest(body, { 'content-length': String(body.length) }))

    expect(response.status).toBe(413)
    expect((await response.json()).error.code).toBe('PAYLOAD_TOO_LARGE')
  })

  it('색 형식이 틀리면 400 INVALID_INPUT과 어떤 필드가 왜 틀렸는지를 돌려준다', async () => {
    const response = await POST(toPostRequest(JSON.stringify({ ...VALID_INPUT, brandColor: 'blue' })))

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({
      error: {
        code: 'INVALID_INPUT',
        message: '입력값이 올바르지 않습니다',
        issues: [{ path: 'brandColor', message: 'brandColor는 #RRGGBB 또는 #RGB 형식이어야 합니다' }],
      },
    })
  })

  it('허용 출처의 오류 응답에도 그 출처의 CORS 헤더를 붙인다', async () => {
    const response = await POST(toPostRequest('not json', { origin: TEST_ALLOWED_ORIGIN }))

    expect(response.status).toBe(400)
    expect(response.headers.get('access-control-allow-origin')).toBe(TEST_ALLOWED_ORIGIN)
    expect(response.headers.get('vary')).toBe('Origin')
  })
})

describe('OPTIONS /api/design-systems (API-08)', () => {
  it('허용 출처의 preflight면 204와 CORS 헤더를 준다', async () => {
    const response = await OPTIONS(
      new Request('http://localhost:3100/api/design-systems', { method: 'OPTIONS', headers: { origin: TEST_ALLOWED_ORIGIN } })
    )

    expect(response.status).toBe(204)
    expect(response.headers.get('access-control-allow-origin')).toBe(TEST_ALLOWED_ORIGIN)
    expect(response.headers.get('access-control-allow-methods')).toBe('POST, OPTIONS')
  })

  it('허용 목록 밖 출처의 preflight면 403이다', async () => {
    const response = await OPTIONS(
      new Request('http://localhost:3100/api/design-systems', { method: 'OPTIONS', headers: { origin: TEST_FOREIGN_ORIGIN } })
    )

    expect(response.status).toBe(403)
    expect(response.headers.get('access-control-allow-origin')).toBeNull()
  })
})
