import { isLocalDatabaseHost, toDatabaseTarget } from '../lib/databaseTarget'

export const LOCAL_ADMIN_DATABASE_URL = 'postgres://postgres:postgres@localhost:54329/postgres'

export const LOCAL_DEV_DATABASE_URL = 'postgres://postgres:postgres@localhost:54329/dsg_dev'

export const describeDatabaseHost = (url: string): string => {
  if (!URL.canParse(url)) return '(URL 형식이 아님)'
  return toDatabaseTarget(url)?.host ?? '(접속 대상을 읽을 수 없음)'
}

export const isLocalDatabaseUrl = (url: string): boolean => {
  const target = toDatabaseTarget(url)
  return target !== null && isLocalDatabaseHost(target.host)
}

export const assertLocalDatabaseUrl = (url: string): void => {
  if (!isLocalDatabaseUrl(url)) {
    throw new Error(`로컬 DB만 사용합니다. 현재 호스트: ${describeDatabaseHost(url)}`)
  }
}

export const toDatabaseUrl = (url: string, databaseName: string): string => {
  const next = new URL(url)
  next.pathname = `/${databaseName}`
  return next.toString()
}
