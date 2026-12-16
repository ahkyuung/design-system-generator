// covers: E2E-REG-05, API-08
import { expect, test } from '../_support/fixtures'
import { FINANCE_KR_INPUT } from '../_support/inputs'

/** 요청을 보내지 않고 Origin 헤더 값으로만 씀 */
const FOREIGN_ORIGIN = 'https://foreign.example'

test.describe('생성 요청 출처 제한', () => {
  test('허용 목록 밖 Origin으로 생성 요청 → 403', async ({ request, uniqueName }) => {
    const response = await request.post('/api/design-systems', {
      data: { ...FINANCE_KR_INPUT, name: uniqueName() },
      headers: { Origin: FOREIGN_ORIGIN },
    })

    expect(response.status()).toBe(403)
  })

  test('허용 출처(앱 자신)로 생성 요청 → 201, 같은 입력을 다시 보내면 → 200', async ({ request, baseURL, uniqueName }) => {
    const body = { ...FINANCE_KR_INPUT, name: uniqueName() }
    const headers = { Origin: new URL(baseURL ?? '').origin }

    const first = await request.post('/api/design-systems', { data: body, headers })
    const second = await request.post('/api/design-systems', { data: body, headers })

    expect(first.status()).toBe(201)
    expect(second.status()).toBe(200)
  })
})
