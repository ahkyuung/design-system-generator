const LOCAL_DATABASE_HOSTS = ['localhost', '127.0.0.1', '::1', '[::1]']

export const LOCAL_ADMIN_DATABASE_URL = 'postgres://postgres:postgres@localhost:54329/postgres'

export const LOCAL_DEV_DATABASE_URL = 'postgres://postgres:postgres@localhost:54329/dsg_dev'

const toHost = (url: string) => {
  try {
    return new URL(url).hostname
  } catch {
    return '(URL 형식이 아님)'
  }
}

export const isLocalDatabaseUrl = (url: string): boolean => LOCAL_DATABASE_HOSTS.includes(toHost(url))

export const assertLocalDatabaseUrl = (url: string): void => {
  if (!isLocalDatabaseUrl(url)) {
    throw new Error(`로컬 DB만 사용합니다. 현재 호스트: ${toHost(url)}`)
  }
}

export const toDatabaseUrl = (url: string, databaseName: string): string => {
  const next = new URL(url)
  next.pathname = `/${databaseName}`
  return next.toString()
}
