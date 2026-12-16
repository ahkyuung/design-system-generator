import 'server-only'

import type { ConnectionOptions } from 'node:tls'

import { isLocalDatabaseHost, toDatabaseTarget } from '../../lib/databaseTarget'
import { LOCAL_DEV_DATABASE_URL } from '../../test/localDatabase'
import type { IDatabaseTlsEnv } from './poolConfig'
import { toPoolConfig, UNREADABLE_TARGET_MESSAGE } from './poolConfig'

export const REMOTE_MIGRATE_TARGET_ENV = 'DSG_REMOTE_MIGRATE_TARGET'

const DEPLOY_DOC = 'docs/deploy.md §3'
const DEFAULT_POSTGRES_PORT = 5432

type TMigrationCredentials =
  | { url: string }
  | { host: string; port: number; user: string; password: string; database: string; ssl: ConnectionOptions }

interface IMigrationTargetContext {
  env: Readonly<Record<string, string | undefined>>
  isInteractive: boolean
}

/** 공유 풀러는 여러 프로젝트가 같은 호스트를 써서 호스트만으로 Preview·Production 구분 불가 */
export const toMigrationTarget = (url: string): string => {
  const target = toDatabaseTarget(url)
  if (target === null) throw new Error(UNREADABLE_TARGET_MESSAGE)
  return `${target.user}@${target.host}`
}

/** CA를 줄 때는 drizzle-kit이 url 대신 개별 값과 ssl 객체를 받아야 pg에 CA가 넘어감 */
export const toMigrationCredentials = (url: string, env: IDatabaseTlsEnv): TMigrationCredentials => {
  const { connectionString = url, ssl } = toPoolConfig(url, env)
  if (typeof ssl !== 'object') return { url: connectionString }
  const parsed = new URL(connectionString)
  return {
    host: parsed.hostname.replace(/^\[(.+)\]$/, '$1'),
    port: parsed.port === '' ? DEFAULT_POSTGRES_PORT : Number(parsed.port),
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database: decodeURIComponent(parsed.pathname.slice(1)),
    ssl,
  }
}

/** 확인 값은 다른 프로젝트 적용을, TTY 확인은 비대화형 실행(에이전트·CI)을 막음 */
export const resolveMigrationDatabaseUrl = ({ env, isInteractive }: IMigrationTargetContext): string => {
  const url = env.DATABASE_URL ?? LOCAL_DEV_DATABASE_URL
  if (!URL.canParse(url)) throw new Error('DATABASE_URL이 URL 형식이 아닙니다')
  const target = toDatabaseTarget(url)
  if (target === null) throw new Error(UNREADABLE_TARGET_MESSAGE)
  if (isLocalDatabaseHost(target.host)) return url

  const { host } = target
  const confirmed = env[REMOTE_MIGRATE_TARGET_ENV]
  if (confirmed === undefined || confirmed.length === 0) {
    throw new Error(`원격 DB(${host})에는 마이그레이션하지 않습니다. 사람이 원격에 적용할 때는 ${DEPLOY_DOC} 절차를 따르세요`)
  }
  if (confirmed !== toMigrationTarget(url)) {
    throw new Error(`${REMOTE_MIGRATE_TARGET_ENV}가 DATABASE_URL의 사용자@호스트와 다릅니다(호스트: ${host}). 적용할 프로젝트를 다시 확인하세요`)
  }
  if (!isInteractive) {
    throw new Error('원격 마이그레이션은 사람이 터미널에서 직접 실행할 때만 합니다. 대화형이 아닌 실행(에이전트, CI, 파이프)은 거부합니다')
  }
  return url
}
