import { describe, expect, it } from 'vitest'

import type { TGeneratorFormValues } from '../generator.interface'
import { DesignSystemRequestError, NETWORK_ERROR_MESSAGE, postDesignSystem, UNKNOWN_ERROR_MESSAGE } from './designSystemApi'

const VALUES: TGeneratorFormValues = { brandColor: '#2563eb', name: 'acme-bank', domain: 'finance', priceConvention: 'kr', radius: 'md' }

const respondWith =
  (response: Response): typeof fetch =>
  async () =>
    response

const catchRequestError = async (run: () => Promise<unknown>): Promise<DesignSystemRequestError> => {
  try {
    await run()
  } catch (error) {
    if (error instanceof DesignSystemRequestError) return error
    throw error
  }
  throw new Error('DesignSystemRequestError가 나지 않았습니다')
}

describe('postDesignSystem (WEB-02, API-07)', () => {
  it('성공하면 id와 대비 검사 결과 목록을 돌려준다', async () => {
    const body = { id: '0123456789abcdef', report: { checks: [{ status: 'pass' }, { status: 'adjusted' }] } }

    const created = await postDesignSystem(VALUES, respondWith(Response.json(body, { status: 201 })))

    expect(created).toEqual({ id: '0123456789abcdef', checkStatuses: ['pass', 'adjusted'] })
  })

  it('일반 도메인이면 가격 관례를 뺀 본문을 POST로 보낸다', async () => {
    const sent: RequestInit[] = []
    const request: typeof fetch = async (_input, init) => {
      sent.push(init ?? {})
      return Response.json({ id: '0123456789abcdef', report: { checks: [] } }, { status: 201 })
    }

    await postDesignSystem({ ...VALUES, domain: 'general', priceConvention: 'global' }, request)

    expect(sent[0]?.method).toBe('POST')
    expect(JSON.parse(String(sent[0]?.body))).toEqual({ brandColor: '#2563eb', name: 'acme-bank', domain: 'general', radius: 'md' })
  })

  it('네트워크 오류면 연결 실패 문구로 던진다', async () => {
    const request: typeof fetch = async () => {
      throw new TypeError('Failed to fetch')
    }

    const error = await catchRequestError(() => postDesignSystem(VALUES, request))

    expect(error.message).toBe(NETWORK_ERROR_MESSAGE)
    expect(error.issues).toEqual([])
  })

  it('오류 본문이 IErrorResponse면 그 message와 issues를 담는다', async () => {
    const body = { error: { code: 'INVALID_INPUT', message: '입력값이 올바르지 않습니다', issues: [{ path: 'name', message: '형식 오류' }] } }

    const error = await catchRequestError(() => postDesignSystem(VALUES, respondWith(Response.json(body, { status: 400 }))))

    expect(error.message).toBe('입력값이 올바르지 않습니다')
    expect(error.issues).toEqual([{ path: 'name', message: '형식 오류' }])
  })

  it.each([
    ['JSON이 아닌 오류 본문(프록시 HTML 등)', new Response('<html>Bad Gateway</html>', { status: 502 })],
    ['API-07 모양이 아닌 오류 본문', Response.json({ message: 'oops' }, { status: 500 })],
  ])('%s이면 일반 문구로 던진다', async (_label, response) => {
    const error = await catchRequestError(() => postDesignSystem(VALUES, respondWith(response)))

    expect(error.message).toBe(UNKNOWN_ERROR_MESSAGE)
  })

  it.each([
    ['id가 없는 성공 본문', { report: { checks: [] } }],
    ['모르는 검사 결과가 있는 성공 본문', { id: '0123456789abcdef', report: { checks: [{ status: 'ok' }] } }],
    ['JSON이 아닌 성공 본문', null],
  ])('%s이면 일반 문구로 던진다', async (_label, body) => {
    const response = body === null ? new Response('ok', { status: 201 }) : Response.json(body, { status: 201 })

    const error = await catchRequestError(() => postDesignSystem(VALUES, respondWith(response)))

    expect(error.message).toBe(UNKNOWN_ERROR_MESSAGE)
  })
})
