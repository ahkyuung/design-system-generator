import type { INormalizedInput } from '@dsg/core'

import { fileURLToPath } from 'node:url'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { Client } from 'pg'

import { assertLocalDatabaseUrl, toDatabaseUrl } from './localDatabase'

const MIGRATIONS_FOLDER = fileURLToPath(new URL('../../drizzle', import.meta.url))

/** SQL 식별자에 그대로 넣으므로 고정 접두사와 소문자·숫자·밑줄만 허용 */
const TEST_DATABASE_NAME = /^dsg_(test|e2e)_[a-z0-9_]+$/

export interface ITestDatabase {
  databaseUrl: string
  drop: () => Promise<void>
}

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

export const createTestDatabase = async (adminUrl: string, databaseName: string): Promise<ITestDatabase> => {
  assertLocalDatabaseUrl(adminUrl)
  if (!TEST_DATABASE_NAME.test(databaseName)) throw new Error(`테스트 DB 이름 형식이 아닙니다: ${databaseName}`)
  // CREATE DATABASE는 매개변수 바인딩 불가. 이름은 위에서 형식 검사함
  await runOnAdminDatabase(adminUrl, `CREATE DATABASE "${databaseName}"`)
  const drop = () => runOnAdminDatabase(adminUrl, `DROP DATABASE IF EXISTS "${databaseName}" WITH (FORCE)`)

  const databaseUrl = toDatabaseUrl(adminUrl, databaseName)
  const database = drizzle({ connection: { connectionString: databaseUrl } })
  try {
    await migrate(database, { migrationsFolder: MIGRATIONS_FOLDER })
  } catch (error) {
    await database.$client.end()
    await drop()
    throw error
  }
  await database.$client.end()
  return { databaseUrl, drop }
}

export interface ITestDesignSystemRow {
  id: string
  input: INormalizedInput
  generatorMajor: number
}

// 이전 주 버전 행은 API로 만들 수 없어 직접 삽입
export const insertTestDesignSystemRow = async (databaseUrl: string, row: ITestDesignSystemRow): Promise<void> => {
  assertLocalDatabaseUrl(databaseUrl)
  const client = new Client({ connectionString: databaseUrl })
  await client.connect()
  try {
    await client.query('INSERT INTO design_systems (id, input, generator_major) VALUES ($1, $2, $3)', [
      row.id,
      JSON.stringify(row.input),
      row.generatorMajor,
    ])
  } finally {
    await client.end()
  }
}
