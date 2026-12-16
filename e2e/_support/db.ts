import type { ITestDesignSystemRow } from '../../apps/web/src/test/testDatabase'
import { createTestDatabase, insertTestDesignSystemRow } from '../../apps/web/src/test/testDatabase'
import { readE2eEnv } from './env'

export const createE2eDatabase = async (): Promise<() => Promise<void>> => {
  const { adminDatabaseUrl, databaseName } = readE2eEnv()
  const { drop } = await createTestDatabase(adminDatabaseUrl, databaseName)
  return drop
}

export const insertDesignSystemRow = (row: ITestDesignSystemRow): Promise<void> => insertTestDesignSystemRow(readE2eEnv().databaseUrl, row)
