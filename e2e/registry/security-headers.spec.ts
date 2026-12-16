// covers: E2E-REG-06, API-10
import { expect, test } from '../_support/fixtures'
import { FINANCE_KR_INPUT } from '../_support/inputs'
import { designSystemPath } from '../_support/selectors'

// 기대값 출처: API-10
const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'content-security-policy': "frame-ancestors 'none'",
} as const

test.describe('보안 헤더', () => {
  test('화면·조회 API·레지스트리·생성 API 응답 → 보안 헤더 3종이 붙고 공개 CORS 헤더도 그대로다', async ({ page, request, createDesignSystem }) => {
    const created = await createDesignSystem(FINANCE_KR_INPUT)

    const responses = [
      await page.goto('/'),
      await page.goto(designSystemPath(created.id)),
      await request.get(`/api/design-systems/${created.id}`),
      await request.get(`/registry/${created.id}/registry.json`),
    ]

    for (const response of responses) {
      expect.soft(response?.headers()).toMatchObject(SECURITY_HEADERS)
    }
    expect(responses[2]?.headers()['access-control-allow-origin']).toBe('*')
    expect(responses[3]?.headers()['access-control-allow-origin']).toBe('*')
  })

  test('생성 API의 사전 요청(OPTIONS) 응답 → 보안 헤더 3종과 허용 출처 CORS 헤더가 함께 온다', async ({ request, baseURL }) => {
    const response = await request.fetch('/api/design-systems', {
      method: 'OPTIONS',
      headers: { Origin: baseURL ?? '', 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' },
    })

    expect(response.headers()).toMatchObject(SECURITY_HEADERS)
    expect(response.headers()['access-control-allow-origin']).toBe(baseURL)
  })
})
