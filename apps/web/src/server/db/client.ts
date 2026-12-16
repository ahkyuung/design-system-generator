import 'server-only'

import type { NodePgDatabase } from 'drizzle-orm/node-postgres'
import { drizzle } from 'drizzle-orm/node-postgres'
import type { Pool } from 'pg'

import { getServerEnv } from '../env'
import { toPoolConfig } from './poolConfig'
import * as schema from './schema'

type TDatabase = NodePgDatabase<typeof schema> & { $client: Pool }

interface IDatabaseCache {
  dsgDatabase?: TDatabase
}

// dev 서버 HMR이 이 모듈을 다시 불러와도 연결 풀이 하나이도록 globalThis에 보관
// globalThis에 이 앱이 붙인 속성의 타입 없음
const cache = globalThis as typeof globalThis & IDatabaseCache

/** Supabase 트랜잭션 풀러에서는 prepared statement 불가라 `.prepare(name)` 사용 금지 @see https://node-postgres.com/features/queries#prepared-statements */
export const getDb = (): TDatabase => {
  if (cache.dsgDatabase) return cache.dsgDatabase
  const { DATABASE_URL, DATABASE_CA_CERT } = getServerEnv()
  const created = drizzle({ connection: toPoolConfig(DATABASE_URL, { DATABASE_CA_CERT }), schema })
  // 쉬는 연결이 끊기면 풀이 'error'를 내고, 처리하지 않으면 프로세스가 죽음
  created.$client.on('error', error => {
    console.error('[db] 연결 풀 오류', error.message)
  })
  cache.dsgDatabase = created
  return created
}

export const closeDb = async (): Promise<void> => {
  const current = cache.dsgDatabase
  if (!current) return
  cache.dsgDatabase = undefined
  await current.$client.end()
}
