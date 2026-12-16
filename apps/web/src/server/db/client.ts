import 'server-only'

import type { NodePgDatabase } from 'drizzle-orm/node-postgres'
import { drizzle } from 'drizzle-orm/node-postgres'
import type { Pool } from 'pg'

import { getServerEnv } from '../env'
import * as schema from './schema'

type TDatabase = NodePgDatabase<typeof schema> & { $client: Pool }

// 요청마다 만들면 연결이 쌓이므로 프로세스에 하나만 둠
let database: TDatabase | null = null

/** Supabase 트랜잭션 풀러에서는 prepared statement 불가라 `.prepare(name)` 사용 금지 @see https://node-postgres.com/features/queries#prepared-statements */
export const getDb = (): TDatabase => {
  if (database) return database
  const created = drizzle({ connection: { connectionString: getServerEnv().DATABASE_URL }, schema })
  // 쉬는 연결이 끊기면 풀이 'error'를 내고, 처리하지 않으면 프로세스가 죽음
  created.$client.on('error', error => {
    console.error('[db] 연결 풀 오류', error.message)
  })
  database = created
  return created
}

export const closeDb = async (): Promise<void> => {
  if (!database) return
  const current = database
  database = null
  await current.$client.end()
}
