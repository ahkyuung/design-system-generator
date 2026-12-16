import type { Nullable } from './types'

const DATABASE_PROTOCOLS = ['postgres:', 'postgresql:']
const LOCAL_DATABASE_HOSTS = ['localhost', '127.0.0.1', '::1']
// pg는 이 쿼리 매개변수를 URL의 호스트·포트보다 앞세우므로 남기면 검사한 호스트와 실제 접속 대상이 달라짐
const TARGET_OVERRIDE_PARAMS = ['host', 'hostaddr', 'port']
const IPV6_BRACKETS = /^\[(.+)\]$/

export interface IDatabaseTarget {
  host: string
  user: string
}

const decode = (text: string): Nullable<string> => {
  try {
    return decodeURIComponent(text)
  } catch {
    return null
  }
}

export const toDatabaseTarget = (url: string): Nullable<IDatabaseTarget> => {
  if (!URL.canParse(url)) return null
  const parsed = new URL(url)
  if (!DATABASE_PROTOCOLS.includes(parsed.protocol)) return null
  const hasOverride = [...parsed.searchParams.keys()].some(key => TARGET_OVERRIDE_PARAMS.includes(key.toLowerCase()))
  if (hasOverride) return null
  const host = decode(parsed.hostname)?.replace(IPV6_BRACKETS, '$1')
  const user = decode(parsed.username)
  if (host === undefined || host === '' || host.startsWith('/') || user === null) return null
  return { host, user }
}

export const isLocalDatabaseHost = (host: string): boolean => LOCAL_DATABASE_HOSTS.includes(host)
