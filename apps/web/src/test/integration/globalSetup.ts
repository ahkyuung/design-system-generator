import { randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { Client } from 'pg'
import type { TestProject } from 'vitest/node'

import { assertLocalDatabaseUrl, LOCAL_ADMIN_DATABASE_URL, toDatabaseUrl } from '../localDatabase'

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string
  }
}

const MIGRATIONS_FOLDER = fileURLToPath(new URL('../../../drizzle', import.meta.url))

const runOnAdminDatabase = async (adminUrl: string, statement: string) => {
  const client = new Client({ connectionString: adminUrl })
  try {
    await client.connect()
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    throw new Error(`로컬 Postgres에 연결하지 못했습니다(${reason}). 먼저 yarn db:start를 실행하세요`)
  }
  try {
    await client.query(statement)
  } finally {
    await client.end()
  }
}

export default async function setup(project: TestProject) {
  const adminUrl = process.env.DATABASE_URL ?? LOCAL_ADMIN_DATABASE_URL
  assertLocalDatabaseUrl(adminUrl)
  // CREATE DATABASE는 매개변수 바인딩을 받지 않음. 이름이 고정 접두사 + 16진수라 그대로 넣어도 안전
  const databaseName = `dsg_test_${randomBytes(6).toString('hex')}`
  await runOnAdminDatabase(adminUrl, `CREATE DATABASE "${databaseName}"`)

  const dropDatabase = () => runOnAdminDatabase(adminUrl, `DROP DATABASE IF EXISTS "${databaseName}" WITH (FORCE)`)

  const databaseUrl = toDatabaseUrl(adminUrl, databaseName)
  const database = drizzle({ connection: { connectionString: databaseUrl } })
  try {
    await migrate(database, { migrationsFolder: MIGRATIONS_FOLDER })
  } catch (error) {
    await database.$client.end()
    await dropDatabase()
    throw error
  }
  await database.$client.end()
  project.provide('databaseUrl', databaseUrl)

  return dropDatabase
}
