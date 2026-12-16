import { createRequire } from 'node:module'
import type { PoolConfig } from 'pg'
import { describe, expect, it } from 'vitest'

import { POOL_LIMITS, toPoolConfig } from './poolConfig'

interface IPgConnectionParameters {
  host: string
  ssl: boolean | { ca?: string; rejectUnauthorized?: boolean }
}

// pg가 연결할 때 쓰는 설정을 그대로 확인하려고 패키지 exports의 내부 모듈을 부름. 연결 문자열 파싱 결과가 config를 덮어쓰는 순서가 여기 있음
const ConnectionParameters: new (config: PoolConfig) => IPgConnectionParameters = createRequire(import.meta.url)('pg/lib/connection-parameters')

const toPgParameters = (config: PoolConfig) => new ConnectionParameters(config)

// 테스트용 원격 주소. 접속하지 않음. 비밀번호 자리에는 가짜 값
const REMOTE_URL = 'postgres://postgres.projref:not-a-real-password@pooler.example.com:6543/postgres'
const FAKE_CA = '-----BEGIN CERTIFICATE-----\nMIIBfakefakefake\n-----END CERTIFICATE-----\n'

const catchMessage = (run: () => unknown): string => {
  try {
    run()
  } catch (error) {
    if (error instanceof Error) return error.message
  }
  throw new Error('던지지 않았습니다')
}

describe('toPoolConfig — 로컬 주소 (data.md §1)', () => {
  it.each([
    'postgres://postgres:postgres@localhost:54329/dsg_dev',
    'postgres://postgres:postgres@127.0.0.1:54329/dsg_dev',
    'postgres://postgres:postgres@[::1]:54329/dsg_dev',
  ])('%s는 TLS 설정 없이 그대로 쓴다', url => {
    const config = toPoolConfig(url, {})

    expect(config.connectionString).toBe(url)
    expect(config.ssl).toBeUndefined()
  })
})

describe('toPoolConfig — 원격 주소의 TLS (docs/deploy.md §2-3)', () => {
  it('TLS 설정이 없으면 던진다', () => {
    expect(() => toPoolConfig(REMOTE_URL, {})).toThrow('원격 DB 연결에 TLS 설정이 없습니다')
  })

  it.each([
    ['sslmode=require'],
    ['sslmode=verify-full'],
    ['sslmode=verify-ca'],
    ['ssl=true'],
    ['ssl=1'],
  ])('CA 없이 %s면 연결 문자열을 그대로 쓰고, pg는 인증서를 검증하는 TLS로 붙는다', query => {
    const url = `${REMOTE_URL}?${query}`

    const config = toPoolConfig(url, {})

    const { ssl } = toPgParameters(config)
    expect(config.connectionString).toBe(url)
    expect(ssl === true || (typeof ssl === 'object' && ssl.rejectUnauthorized !== false)).toBe(true)
  })

  it.each([
    ['sslmode=no-verify'],
    ['sslmode=disable'],
    ['sslmode=prefer'],
    ['sslmode=allow'],
    ['ssl=0'],
    ['ssl=false'],
    ['ssl=no-verify'],
    ['sslmode=require&uselibpqcompat=true'],
    ['sslmode=require&sslrootcert=/tmp/ca.pem'],
    ['sslmode=require&sslmode=disable'],
  ])('검증을 끄거나 우회하는 %s가 있으면 CA가 있어도 던진다', query => {
    const url = `${REMOTE_URL}?${query}`

    expect(() => toPoolConfig(url, {})).toThrow('원격 DB 연결에서 쓸 수 없는 TLS 설정입니다')
    expect(() => toPoolConfig(url, { DATABASE_CA_CERT: FAKE_CA })).toThrow('원격 DB 연결에서 쓸 수 없는 TLS 설정입니다')
  })

  it('CA가 있으면 sslmode를 떼고 ssl에 CA와 인증서 검증을 넣는다', () => {
    const config = toPoolConfig(`${REMOTE_URL}?sslmode=verify-full&application_name=dsg`, { DATABASE_CA_CERT: FAKE_CA })

    expect(config.connectionString).toBe(`${REMOTE_URL}?application_name=dsg`)
    expect(config.ssl).toEqual({ ca: FAKE_CA, rejectUnauthorized: true })
  })

  it.each([['sslmode=require'], ['sslmode=require&sslnegotiation=direct']])('CA가 있으면 %s를 pg가 파싱한 뒤에도 CA 설정이 남는다', query => {
    const config = toPoolConfig(`${REMOTE_URL}?${query}`, { DATABASE_CA_CERT: FAKE_CA })

    const { ssl } = toPgParameters(config)

    expect(ssl).toEqual({ ca: FAKE_CA, rejectUnauthorized: true })
  })

  it('Vercel 환경변수에 줄바꿈을 \\n 글자로 넣은 CA도 PEM으로 되돌린다', () => {
    const config = toPoolConfig(REMOTE_URL, { DATABASE_CA_CERT: FAKE_CA.replaceAll('\n', '\\n') })

    expect(config.ssl).toEqual({ ca: FAKE_CA, rejectUnauthorized: true })
  })

  it('CA가 PEM 인증서 형식이 아니면 던진다', () => {
    expect(() => toPoolConfig(REMOTE_URL, { DATABASE_CA_CERT: 'not-a-certificate' })).toThrow('DATABASE_CA_CERT가 PEM 인증서 형식이 아닙니다')
  })

  it('pg가 ?host=로 다른 곳에 붙는 주소면 던진다', () => {
    expect(() => toPoolConfig('postgres://postgres:postgres@localhost:54329/dsg_dev?host=pooler.example.com', {})).toThrow(
      'DATABASE_URL에서 접속 대상을 읽을 수 없습니다'
    )
  })

  it('어떤 거부 메시지에도 주소·사용자 이름·비밀번호를 넣지 않는다 (SEC-09)', () => {
    const messages = [
      catchMessage(() => toPoolConfig(REMOTE_URL, {})),
      catchMessage(() => toPoolConfig(`${REMOTE_URL}?sslmode=no-verify`, {})),
      catchMessage(() => toPoolConfig(`${REMOTE_URL}?host=other.example.com`, {})),
      catchMessage(() => toPoolConfig(REMOTE_URL, { DATABASE_CA_CERT: 'not-a-certificate' })),
    ]

    for (const message of messages) {
      expect(message).not.toMatch(/not-a-real-password|projref|pooler\.example\.com|other\.example\.com/)
    }
  })
})

describe('toPoolConfig — 풀 상한과 시간 제한 (data.md §3)', () => {
  it('로컬·원격 모두 같은 상한과 시간 제한을 준다', () => {
    const local = toPoolConfig('postgres://postgres:postgres@localhost:54329/dsg_dev', {})
    const remote = toPoolConfig(`${REMOTE_URL}?sslmode=verify-full`, {})

    expect(local).toMatchObject(POOL_LIMITS)
    expect(remote).toMatchObject(POOL_LIMITS)
    expect(POOL_LIMITS.max).toBeLessThanOrEqual(5)
    expect(POOL_LIMITS.connectionTimeoutMillis).toBeGreaterThan(0)
  })
})
