import { afterEach, describe, expect, it, vi } from 'vitest'

import { getServerEnv } from './env'

describe('getServerEnv (SRV-09)', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('ALLOWED_ORIGINS를 쉼표로 나누고 출처 모양으로 맞춘다', () => {
    vi.stubEnv('ALLOWED_ORIGINS', ' https://a.example/ , http://localhost:3100,')
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://a.example/')

    const env = getServerEnv()

    expect(env.ALLOWED_ORIGINS).toEqual(['https://a.example', 'http://localhost:3100'])
    expect(env.NEXT_PUBLIC_SITE_URL).toBe('https://a.example')
  })

  it.each(['DATABASE_URL', 'ALLOWED_ORIGINS', 'NEXT_PUBLIC_SITE_URL'])('%s가 없으면 던진다', name => {
    vi.stubEnv(name, undefined)

    expect(() => getServerEnv()).toThrow(`${name}`)
  })

  it('ALLOWED_ORIGINS가 비어 있으면 던진다', () => {
    vi.stubEnv('ALLOWED_ORIGINS', ' , ')

    expect(() => getServerEnv()).toThrow('ALLOWED_ORIGINS가 비어 있습니다')
  })

  it('오류 메시지에 DATABASE_URL 값을 넣지 않는다 (SEC-09)', () => {
    vi.stubEnv('DATABASE_URL', 'secret-value-not-a-url')

    expect(() => getServerEnv()).toThrow('DATABASE_URL이 URL 형식이 아닙니다')
    expect(() => getServerEnv()).not.toThrow(/secret-value-not-a-url/)
  })
})
