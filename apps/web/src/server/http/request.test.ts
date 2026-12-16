import { describe, expect, it } from 'vitest'

import { ApiError } from './apiError'
import { assertAllowedOrigin, assertDesignSystemId, MAX_BODY_BYTES, parseDesignSystemInput, readJsonBody } from './request'

const ALLOWED = ['http://localhost:3100']

/** Node(undici)는 스트림 본문에 `duplex: 'half'`를 요구하는데 DOM lib의 RequestInit에는 이 속성이 없음 */
interface IStreamingRequestInit extends RequestInit {
  duplex: 'half'
}

const toStreamingRequest = (text: string) => {
  const bytes = new TextEncoder().encode(text)
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (let offset = 0; offset < bytes.length; offset += 100) controller.enqueue(bytes.slice(offset, offset + 100))
      controller.close()
    },
  })
  const init: IStreamingRequestInit = { method: 'POST', body, duplex: 'half' }
  return new Request('http://localhost/api', init)
}

const toAbortedRequest = () => {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('{"brandColor":'))
      controller.error(new Error('aborted'))
    },
  })
  const init: IStreamingRequestInit = { method: 'POST', body, duplex: 'half' }
  return new Request('http://localhost/api', init)
}

const toJsonOfBytes = (byteLength: number) => JSON.stringify({ pad: 'x'.repeat(byteLength - '{"pad":""}'.length) })

const catchApiError = async (run: () => unknown): Promise<ApiError> => {
  try {
    await run()
  } catch (error) {
    if (error instanceof ApiError) return error
    throw error
  }
  throw new Error('ApiError가 나지 않았습니다')
}

describe('readJsonBody (API-09)', () => {
  it('정확히 2048바이트면 읽는다', async () => {
    const text = toJsonOfBytes(MAX_BODY_BYTES)

    const body = await readJsonBody(new Request('http://localhost/api', { method: 'POST', body: text }), MAX_BODY_BYTES)

    expect(new TextEncoder().encode(text).length).toBe(2048)
    expect(body).toEqual(JSON.parse(text))
  })

  it.each([
    [
      'Content-Length가 있는 본문',
      (text: string) => new Request('http://localhost/api', { method: 'POST', body: text, headers: { 'content-length': String(text.length) } }),
    ],
    ['Content-Length 없이 조각으로 오는 본문', toStreamingRequest],
  ])('%s이 2049바이트면 413 PAYLOAD_TOO_LARGE다', async (_label, toRequest) => {
    const request = toRequest(toJsonOfBytes(MAX_BODY_BYTES + 1))

    const error = await catchApiError(() => readJsonBody(request, MAX_BODY_BYTES))

    expect(error.code).toBe('PAYLOAD_TOO_LARGE')
    expect(error.status).toBe(413)
  })

  it('Content-Length가 크면 본문을 읽지 않고 413이다', async () => {
    const request = new Request('http://localhost/api', { method: 'POST', body: '{}', headers: { 'content-length': '100000' } })

    const error = await catchApiError(() => readJsonBody(request, MAX_BODY_BYTES))

    expect(error.status).toBe(413)
    expect(request.bodyUsed).toBe(false)
  })

  it('클라이언트가 본문을 보내다 끊으면 400 INVALID_INPUT이다 (서버 오류로 남기지 않는다)', async () => {
    const error = await catchApiError(() => readJsonBody(toAbortedRequest(), MAX_BODY_BYTES))

    expect(error.code).toBe('INVALID_INPUT')
    expect(error.status).toBe(400)
    expect(error.message).toBe('요청 본문을 끝까지 받지 못했습니다')
  })

  it.each([
    ['JSON이 아니면', '{"brandColor":'],
    ['비어 있으면', ''],
  ])('%s 400 INVALID_INPUT이다', async (_label, text) => {
    const error = await catchApiError(() => readJsonBody(new Request('http://localhost/api', { method: 'POST', body: text }), MAX_BODY_BYTES))

    expect(error.code).toBe('INVALID_INPUT')
    expect(error.status).toBe(400)
  })
})

describe('assertAllowedOrigin (API-08)', () => {
  it.each([
    ['허용 목록의 출처', { origin: 'http://localhost:3100' }],
    ['Origin이 없는 서버 간 요청', {}],
  ])('%s면 통과한다', (_label, headers: Record<string, string>) => {
    expect(() => assertAllowedOrigin(new Request('http://localhost/api', { headers }), ALLOWED)).not.toThrow()
  })

  it.each(['https://evil.example', 'http://localhost:3101', 'null'])('Origin이 %s면 403 FORBIDDEN_ORIGIN이다', async origin => {
    const error = await catchApiError(() => assertAllowedOrigin(new Request('http://localhost/api', { headers: { origin } }), ALLOWED))

    expect(error.code).toBe('FORBIDDEN_ORIGIN')
    expect(error.status).toBe(403)
  })
})

describe('parseDesignSystemInput (INPUT, SEC-01)', () => {
  it('정규화된 입력을 돌려준다', () => {
    const input = parseDesignSystemInput({ brandColor: '#ABC', name: 'acme' })

    expect(input).toEqual({ brandColor: '#aabbcc', name: 'acme', domain: 'general', radius: 'md' })
  })

  it('색 형식이 틀리면 400과 필드·이유를 담은 issues를 던진다', async () => {
    const error = await catchApiError(() => parseDesignSystemInput({ brandColor: '#12345', name: 'acme' }))

    expect(error.status).toBe(400)
    expect(error.issues).toEqual([{ path: 'brandColor', message: 'brandColor는 #RRGGBB 또는 #RGB 형식이어야 합니다' }])
  })

  it('모르는 키가 있으면 400이다', async () => {
    const error = await catchApiError(() => parseDesignSystemInput({ brandColor: '#123456', name: 'acme', color: 'red' }))

    expect(error.code).toBe('INVALID_INPUT')
    expect(error.issues?.length).toBe(1)
  })
})

describe('assertDesignSystemId (API-04)', () => {
  it.each(['0123456789ABCDEF', 'short', '../../etc/passwd'])('%s면 400이다', async id => {
    const error = await catchApiError(() => assertDesignSystemId(id))

    expect(error.status).toBe(400)
    expect(error.issues).toEqual([{ path: 'id', message: 'id는 16자의 16진수 소문자여야 합니다' }])
  })
})
