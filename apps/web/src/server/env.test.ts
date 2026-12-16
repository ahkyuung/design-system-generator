import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { TEST_ALLOWED_ORIGIN, TEST_SITE_URL } from '@/test/testEnv'

import { getServerEnv, toServerEnvInput } from './env'

describe('getServerEnv (SRV-09)', () => {
  beforeEach(() => {
    vi.stubEnv('DATABASE_URL', 'postgres://postgres:postgres@localhost:54329/dsg_unit_tests_do_not_use_db')
    vi.stubEnv('ALLOWED_ORIGINS', TEST_ALLOWED_ORIGIN)
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', TEST_SITE_URL)
  })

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

  it.each([
    ['file:///etc/passwd'],
    ['data:text/plain;hi'],
    ['ftp://a.example'],
  ])('ALLOWED_ORIGINS에 http(s)가 아닌 주소(%s)가 있으면 null 출처가 허용되지 않게 던진다', origin => {
    vi.stubEnv('ALLOWED_ORIGINS', `https://a.example,${origin}`)

    expect(() => getServerEnv()).toThrow('ALLOWED_ORIGINS의 항목은 http(s) 출처여야 합니다')
  })

  it.each([
    ['쿼리', 'https://a.example/?x=1'],
    ['해시', 'https://a.example/#top'],
    ['사용자 정보', 'https://user:pw@a.example'],
    ['http(s)가 아닌 스킴', 'ftp://a.example'],
  ])('NEXT_PUBLIC_SITE_URL에 %s가 있으면 값을 넣지 않은 메시지로 던진다', (_label, siteUrl) => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', siteUrl)

    expect(() => getServerEnv()).toThrow('NEXT_PUBLIC_SITE_URL은 쿼리·해시·사용자 정보가 없는 http(s) 주소여야 합니다')
    expect(() => getServerEnv()).not.toThrow(/user:pw|x=1|#top/)
  })

  it('DATABASE_CA_CERT는 선택 값이고, 있으면 그대로 돌려준다', () => {
    vi.stubEnv('DATABASE_CA_CERT', '-----BEGIN CERTIFICATE-----\nAA\n-----END CERTIFICATE-----')

    expect(getServerEnv().DATABASE_CA_CERT).toBe('-----BEGIN CERTIFICATE-----\nAA\n-----END CERTIFICATE-----')
  })

  it('오류 메시지에 DATABASE_URL 값을 넣지 않는다 (SEC-09)', () => {
    vi.stubEnv('DATABASE_URL', 'secret-value-not-a-url')

    expect(() => getServerEnv()).toThrow('DATABASE_URL이 URL 형식이 아닙니다')
    expect(() => getServerEnv()).not.toThrow(/secret-value-not-a-url/)
  })
})

describe('toServerEnvInput — Vercel Preview 주소 (docs/deploy.md §4)', () => {
  const PREVIEW = {
    VERCEL_ENV: 'preview',
    VERCEL_BRANCH_URL: 'dsg-git-feature-team.vercel.app',
    VERCEL_URL: 'dsg-abc123-team.vercel.app',
  }

  it('Preview에서 사이트 주소가 없으면 브랜치 URL을 쓰고, 허용 출처에 브랜치·배포 URL을 넣는다', () => {
    expect(toServerEnvInput({ DATABASE_URL: 'postgres://x', ...PREVIEW })).toEqual({
      DATABASE_URL: 'postgres://x',
      ALLOWED_ORIGINS: 'https://dsg-git-feature-team.vercel.app,https://dsg-abc123-team.vercel.app',
      NEXT_PUBLIC_SITE_URL: 'https://dsg-git-feature-team.vercel.app',
    })
  })

  it('Preview에서도 지정한 값이 우선이고, 허용 출처는 지정한 목록 뒤에 Preview 주소를 더한다', () => {
    const input = toServerEnvInput({ ...PREVIEW, ALLOWED_ORIGINS: 'https://a.example', NEXT_PUBLIC_SITE_URL: 'https://a.example' })

    expect(input.NEXT_PUBLIC_SITE_URL).toBe('https://a.example')
    expect(input.ALLOWED_ORIGINS).toBe('https://a.example,https://dsg-git-feature-team.vercel.app,https://dsg-abc123-team.vercel.app')
  })

  it('브랜치 URL이 없으면(CLI 배포 등) 배포 URL을 사이트 주소로 쓴다', () => {
    const input = toServerEnvInput({ VERCEL_ENV: 'preview', VERCEL_URL: 'dsg-abc123-team.vercel.app', VERCEL_BRANCH_URL: ' ' })

    expect(input.NEXT_PUBLIC_SITE_URL).toBe('https://dsg-abc123-team.vercel.app')
    expect(input.ALLOWED_ORIGINS).toBe('https://dsg-abc123-team.vercel.app')
  })

  it.each([['production'], ['development'], [undefined]])('VERCEL_ENV가 %s면 Vercel 주소를 쓰지 않는다', vercelEnv => {
    const input = toServerEnvInput({ ...PREVIEW, VERCEL_ENV: vercelEnv })

    expect(input.NEXT_PUBLIC_SITE_URL).toBeUndefined()
    expect(input.ALLOWED_ORIGINS).toBeUndefined()
  })

  it('지정한 빈 목록은 그대로 넘겨 "비어 있습니다"로 거부되게 한다', () => {
    expect(toServerEnvInput({ ALLOWED_ORIGINS: '' }).ALLOWED_ORIGINS).toBe('')
  })
})

describe('getServerEnv — Vercel Preview (docs/deploy.md §4)', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('Preview에서 ALLOWED_ORIGINS·NEXT_PUBLIC_SITE_URL 없이도 배포 주소로 검증을 통과한다', () => {
    vi.stubEnv('DATABASE_URL', 'postgres://postgres:postgres@localhost:54329/dsg_unit_tests_do_not_use_db')
    vi.stubEnv('ALLOWED_ORIGINS', undefined)
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', undefined)
    vi.stubEnv('VERCEL_ENV', 'preview')
    vi.stubEnv('VERCEL_BRANCH_URL', 'dsg-git-feature-team.vercel.app')
    vi.stubEnv('VERCEL_URL', 'dsg-abc123-team.vercel.app')

    const env = getServerEnv()

    expect(env.NEXT_PUBLIC_SITE_URL).toBe('https://dsg-git-feature-team.vercel.app')
    expect(env.ALLOWED_ORIGINS).toEqual(['https://dsg-git-feature-team.vercel.app', 'https://dsg-abc123-team.vercel.app'])
  })

  it('Production에서는 두 값이 없으면 지금처럼 던진다', () => {
    vi.stubEnv('DATABASE_URL', 'postgres://postgres:postgres@localhost:54329/dsg_unit_tests_do_not_use_db')
    vi.stubEnv('ALLOWED_ORIGINS', undefined)
    vi.stubEnv('VERCEL_ENV', 'production')
    vi.stubEnv('VERCEL_URL', 'dsg-abc123-team.vercel.app')

    expect(() => getServerEnv()).toThrow('ALLOWED_ORIGINS가 없습니다')
  })
})
