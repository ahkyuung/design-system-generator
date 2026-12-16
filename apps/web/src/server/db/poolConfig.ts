import 'server-only'

import type { PoolConfig } from 'pg'

import { isLocalDatabaseHost, toDatabaseTarget } from '../../lib/databaseTarget'

export interface IDatabaseTlsEnv {
  DATABASE_CA_CERT?: string
}

export const POOL_LIMITS = {
  max: 3,
  connectionTimeoutMillis: 5_000,
  idleTimeoutMillis: 5_000,
} as const satisfies PoolConfig

const VERIFIED_SSL_MODES = ['require', 'verify-ca', 'verify-full']
const VERIFIED_SSL_FLAGS = ['true', '1']
// CA를 코드로 줄 때는 모두 뗌(연결 문자열 파싱 결과가 코드의 ssl 객체를 덮어씀)
const SSL_PARAMS = ['ssl', 'sslmode', 'sslcert', 'sslkey', 'sslrootcert', 'uselibpqcompat', 'sslnegotiation']
// sslrootcert·sslcert·sslkey는 서버 파일을 읽고, uselibpqcompat=true는 인증서 검증을 끔
const UNSUPPORTED_SSL_PARAMS = ['sslcert', 'sslkey', 'sslrootcert', 'uselibpqcompat']
const PEM_CERTIFICATE = /-----BEGIN CERTIFICATE-----[\s\S]+-----END CERTIFICATE-----/
const ESCAPED_NEWLINE = /\\n/g

const DEPLOY_DOC = 'docs/deploy.md §2-3'
export const UNREADABLE_TARGET_MESSAGE =
  'DATABASE_URL에서 접속 대상을 읽을 수 없습니다. postgres:// 주소이고 host·hostaddr·port 쿼리 매개변수가 없어야 합니다'
const MISSING_TLS_MESSAGE = `원격 DB 연결에 TLS 설정이 없습니다. DATABASE_URL에 sslmode=verify-full을 붙이거나 DATABASE_CA_CERT를 설정하세요(${DEPLOY_DOC})`
const UNSAFE_TLS_MESSAGE = `원격 DB 연결에서 쓸 수 없는 TLS 설정입니다. 인증서 검증을 끄거나 파일 경로를 쓰는 매개변수를 빼세요(${DEPLOY_DOC})`
const INVALID_CA_MESSAGE = 'DATABASE_CA_CERT가 PEM 인증서 형식이 아닙니다'

// 같은 이름이 여럿이면 마지막 값이 쓰이므로 하나라도 검증을 끄는 값이면 거부
const isVerifiedTls = (params: URLSearchParams): boolean => {
  const sslModes = params.getAll('sslmode')
  const sslFlags = params.getAll('ssl')
  if (sslModes.length + sslFlags.length === 0) return false
  return sslModes.every(mode => VERIFIED_SSL_MODES.includes(mode)) && sslFlags.every(flag => VERIFIED_SSL_FLAGS.includes(flag))
}

const hasUnsafeTls = (params: URLSearchParams): boolean => {
  const hasSslMode = params.has('sslmode') || params.has('ssl')
  const hasUnsupportedParam = UNSUPPORTED_SSL_PARAMS.some(name => params.has(name))
  return hasUnsupportedParam || (hasSslMode && !isVerifiedTls(params))
}

const toCaCertificate = (value: string): string => {
  const pem = value.replace(ESCAPED_NEWLINE, '\n')
  if (!PEM_CERTIFICATE.test(pem)) throw new Error(INVALID_CA_MESSAGE)
  return pem
}

const withoutSslParams = (databaseUrl: string): string => {
  const url = new URL(databaseUrl)
  for (const name of SSL_PARAMS) url.searchParams.delete(name)
  return url.toString()
}

/** pg는 연결 문자열의 sslmode가 코드의 ssl을 덮어써 TLS 매개변수를 뗀 뒤 ssl 객체로 CA 전달 @see https://github.com/brianc/node-postgres/blob/master/packages/pg/lib/connection-parameters.js */
export const toPoolConfig = (databaseUrl: string, env: IDatabaseTlsEnv): PoolConfig => {
  const target = toDatabaseTarget(databaseUrl)
  if (target === null) throw new Error(UNREADABLE_TARGET_MESSAGE)
  const ca = env.DATABASE_CA_CERT === undefined || env.DATABASE_CA_CERT === '' ? null : toCaCertificate(env.DATABASE_CA_CERT)

  if (isLocalDatabaseHost(target.host) && ca === null) return { connectionString: databaseUrl, ...POOL_LIMITS }

  const params = new URL(databaseUrl).searchParams
  if (hasUnsafeTls(params)) throw new Error(UNSAFE_TLS_MESSAGE)
  if (ca !== null) return { connectionString: withoutSslParams(databaseUrl), ssl: { ca, rejectUnauthorized: true }, ...POOL_LIMITS }
  if (!isVerifiedTls(params)) throw new Error(MISSING_TLS_MESSAGE)
  return { connectionString: databaseUrl, ...POOL_LIMITS }
}
