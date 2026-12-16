import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

import { ApiError, toErrorResponse } from './apiError'

describe('toErrorResponse (API-07, SRV-04)', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('ApiError면 상태 코드와 code·message·issues를 담는다', async () => {
    const error = new ApiError('INVALID_INPUT', 400, '입력값이 올바르지 않습니다', [{ path: 'brandColor', message: '형식 오류' }])

    const response = toErrorResponse(error)

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({
      error: { code: 'INVALID_INPUT', message: '입력값이 올바르지 않습니다', issues: [{ path: 'brandColor', message: '형식 오류' }] },
    })
  })

  it('issues가 없으면 키를 넣지 않는다', async () => {
    const response = toErrorResponse(new ApiError('NOT_FOUND', 404, '없음'))

    expect(await response.json()).toEqual({ error: { code: 'NOT_FOUND', message: '없음' } })
  })

  it.each([
    ['SQL 오류', new Error('relation "design_systems" does not exist at SELECT * FROM design_systems')],
    ['zod 오류', z.object({ a: z.string() }).safeParse({}).error],
    ['문자열', 'connection to postgres://postgres:hunter2@db failed'],
  ])('%s처럼 모르는 오류면 500 INTERNAL과 일반 문구만 돌려주고 내부 내용을 넣지 않는다 (SEC-09)', async (_label, error) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    const response = toErrorResponse(error)

    const text = await response.text()
    expect(response.status).toBe(500)
    expect(JSON.parse(text)).toEqual({ error: { code: 'INTERNAL', message: '서버에서 요청을 처리하지 못했습니다. 잠시 뒤 다시 시도하세요' } })
    expect(text).not.toMatch(/design_systems|SELECT|hunter2|postgres|stack|invalid_type/i)
    expect(log).toHaveBeenCalledOnce()
  })

  it('넘긴 헤더를 오류 응답에도 붙인다', () => {
    const response = toErrorResponse(new ApiError('NOT_FOUND', 404, '없음'), { 'Access-Control-Allow-Origin': '*' })

    expect(response.headers.get('access-control-allow-origin')).toBe('*')
  })
})
