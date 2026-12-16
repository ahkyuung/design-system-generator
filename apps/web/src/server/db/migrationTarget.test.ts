import { describe, expect, it } from 'vitest'

import { LOCAL_DEV_DATABASE_URL } from '../../test/localDatabase'
import { REMOTE_MIGRATE_TARGET_ENV, resolveMigrationDatabaseUrl, toMigrationCredentials, toMigrationTarget } from './migrationTarget'

// 테스트용 원격 주소. 접속하지 않음(가드 함수만 부름). 비밀번호 자리에는 가짜 값
const REMOTE_URL = 'postgres://postgres.projref:not-a-real-password@pooler.example.com:5432/postgres'
const REMOTE_TARGET = 'postgres.projref@pooler.example.com'

const catchMessage = (run: () => unknown): string => {
  try {
    run()
  } catch (error) {
    if (error instanceof Error) return error.message
  }
  throw new Error('던지지 않았습니다')
}

describe('toMigrationTarget', () => {
  it('사용자@호스트를 만든다 (비밀번호·포트·DB 이름은 뺀다)', () => {
    expect(toMigrationTarget(REMOTE_URL)).toBe(REMOTE_TARGET)
  })

  it('퍼센트 인코딩된 사용자 이름을 풀어 쓴다', () => {
    expect(toMigrationTarget('postgres://a%2Eb:pw@h.example.com/db')).toBe('a.b@h.example.com')
  })

  it('pg가 ?host=로 다른 곳에 붙는 주소면 확인 값을 만들지 않고 던진다', () => {
    expect(() => toMigrationTarget(`${REMOTE_URL}?host=other.example.com`)).toThrow('DATABASE_URL에서 접속 대상을 읽을 수 없습니다')
  })
})

describe('resolveMigrationDatabaseUrl (data.md §2, docs/deploy.md §3)', () => {
  it('DATABASE_URL이 없으면 로컬 개발 DB를 쓴다', () => {
    expect(resolveMigrationDatabaseUrl({ env: {}, isInteractive: false })).toBe(LOCAL_DEV_DATABASE_URL)
  })

  it.each([
    'postgres://postgres:postgres@localhost:54329/dsg_dev',
    'postgres://postgres:postgres@127.0.0.1:54329/dsg_dev',
    'postgres://postgres:postgres@[::1]:54329/dsg_dev',
  ])('로컬 주소(%s)는 확인 값과 터미널 없이도 허용한다', url => {
    expect(resolveMigrationDatabaseUrl({ env: { DATABASE_URL: url }, isInteractive: false })).toBe(url)
  })

  it('호스트가 localhost여도 ?host=로 원격을 가리키면 로컬로 보지 않고 거부한다', () => {
    const url = 'postgres://postgres:postgres@localhost:54329/dsg_dev?host=pooler.example.com'

    const run = () =>
      resolveMigrationDatabaseUrl({ env: { DATABASE_URL: url, [REMOTE_MIGRATE_TARGET_ENV]: 'postgres@localhost' }, isInteractive: true })

    expect(run).toThrow('DATABASE_URL에서 접속 대상을 읽을 수 없습니다')
  })

  it('원격 주소에 확인 값이 없으면 터미널이어도 거부한다', () => {
    const message = catchMessage(() => resolveMigrationDatabaseUrl({ env: { DATABASE_URL: REMOTE_URL }, isInteractive: true }))

    expect(message).toBe('원격 DB(pooler.example.com)에는 마이그레이션하지 않습니다. 사람이 원격에 적용할 때는 docs/deploy.md §3 절차를 따르세요')
  })

  it.each([
    '1',
    'true',
    'postgres.otherref@pooler.example.com',
    'postgres.projref@other.example.com',
    '',
  ])('확인 값이 사용자@호스트와 다르면(%s) 거부한다', confirmed => {
    const run = () => resolveMigrationDatabaseUrl({ env: { DATABASE_URL: REMOTE_URL, [REMOTE_MIGRATE_TARGET_ENV]: confirmed }, isInteractive: true })

    expect(run).toThrow()
  })

  it('확인 값이 맞아도 터미널이 아니면(에이전트, CI) 거부한다', () => {
    const run = () =>
      resolveMigrationDatabaseUrl({ env: { DATABASE_URL: REMOTE_URL, [REMOTE_MIGRATE_TARGET_ENV]: REMOTE_TARGET }, isInteractive: false })

    expect(run).toThrow('대화형이 아닌 실행(에이전트, CI, 파이프)은 거부합니다')
  })

  it('확인 값이 맞고 터미널이면 원격 주소를 돌려준다', () => {
    const url = resolveMigrationDatabaseUrl({ env: { DATABASE_URL: REMOTE_URL, [REMOTE_MIGRATE_TARGET_ENV]: REMOTE_TARGET }, isInteractive: true })

    expect(url).toBe(REMOTE_URL)
  })

  it('URL이 아니면 거부한다 (값은 메시지에 넣지 않는다)', () => {
    const message = catchMessage(() => resolveMigrationDatabaseUrl({ env: { DATABASE_URL: 'secret-value-not-a-url' }, isInteractive: true }))

    expect(message).toBe('DATABASE_URL이 URL 형식이 아닙니다')
  })

  it('어떤 거부 메시지에도 비밀번호와 사용자 이름을 넣지 않는다 (SEC-09)', () => {
    const messages = [
      catchMessage(() => resolveMigrationDatabaseUrl({ env: { DATABASE_URL: REMOTE_URL }, isInteractive: true })),
      catchMessage(() => resolveMigrationDatabaseUrl({ env: { DATABASE_URL: REMOTE_URL, [REMOTE_MIGRATE_TARGET_ENV]: 'x@y' }, isInteractive: true })),
      catchMessage(() =>
        resolveMigrationDatabaseUrl({ env: { DATABASE_URL: REMOTE_URL, [REMOTE_MIGRATE_TARGET_ENV]: REMOTE_TARGET }, isInteractive: false })
      ),
    ]

    for (const message of messages) {
      expect(message).not.toMatch(/not-a-real-password|projref/)
    }
  })
})

describe('toMigrationCredentials — 앱 연결과 같은 TLS 규칙 (docs/deploy.md §2-3)', () => {
  const FAKE_CA = '-----BEGIN CERTIFICATE-----\nMIIBfake\n-----END CERTIFICATE-----\n'

  it('로컬 주소는 연결 문자열 그대로 넘긴다', () => {
    expect(toMigrationCredentials(LOCAL_DEV_DATABASE_URL, {})).toEqual({ url: LOCAL_DEV_DATABASE_URL })
  })

  it('원격 주소에 TLS 설정이 없으면 마이그레이션도 던진다', () => {
    expect(() => toMigrationCredentials(REMOTE_URL, {})).toThrow('원격 DB 연결에 TLS 설정이 없습니다')
  })

  it('원격 주소에 sslmode=verify-full이 있으면 연결 문자열 그대로 넘긴다', () => {
    expect(toMigrationCredentials(`${REMOTE_URL}?sslmode=verify-full`, {})).toEqual({ url: `${REMOTE_URL}?sslmode=verify-full` })
  })

  it('CA가 있으면 개별 값과 CA를 담은 ssl 객체로 넘긴다', () => {
    const credentials = toMigrationCredentials(`${REMOTE_URL}?sslmode=require`, { DATABASE_CA_CERT: FAKE_CA })

    expect(credentials).toEqual({
      host: 'pooler.example.com',
      port: 5432,
      user: 'postgres.projref',
      password: 'not-a-real-password',
      database: 'postgres',
      ssl: { ca: FAKE_CA, rejectUnauthorized: true },
    })
  })
})
