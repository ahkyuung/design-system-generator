// E2E 전용 환경 파일만 읽음. Vercel에서 받은 로컬 환경 파일은 읽지 않음
import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'

import { isLocalDatabaseUrl, toDatabaseUrl } from '../../apps/web/src/test/localDatabase'

const ENV_FILE = new URL('../../.env.e2e', import.meta.url)

export interface IE2eEnv {
  adminDatabaseUrl: string
  databaseName: string
  databaseUrl: string
  allowedOrigins: string
  siteUrl: string
}

const readRequired = (values: Record<string, string | undefined>, name: string): string => {
  const value = values[name]
  if (value === undefined || value === '') throw new Error(`.env.e2e에 ${name}이 없습니다`)
  return value
}

const toHost = (url: string): string => {
  try {
    return new URL(url).hostname
  } catch {
    return '(URL 형식이 아님)'
  }
}

export const assertE2eDatabaseUrl = (url: string): void => {
  if (!isLocalDatabaseUrl(url)) throw new Error(`E2E는 로컬 DB만 사용합니다. 현재 호스트: ${toHost(url)}`)
}

/** DB 이름은 메인 프로세스가 정해 환경변수로 넘기고 워커·앱 서버가 물려받음 */
export const readE2eEnv = (): IE2eEnv => {
  const values = parseEnv(readFileSync(ENV_FILE, 'utf8'))
  const adminDatabaseUrl = readRequired(values, 'DATABASE_URL')
  assertE2eDatabaseUrl(adminDatabaseUrl)
  process.env.E2E_DATABASE_NAME ??= `dsg_e2e_${Date.now()}`
  const databaseName = process.env.E2E_DATABASE_NAME
  return {
    adminDatabaseUrl,
    databaseName,
    databaseUrl: toDatabaseUrl(adminDatabaseUrl, databaseName),
    allowedOrigins: readRequired(values, 'ALLOWED_ORIGINS'),
    siteUrl: readRequired(values, 'NEXT_PUBLIC_SITE_URL'),
  }
}
