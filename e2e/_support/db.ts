import { createTestDatabase } from '../../apps/web/src/test/testDatabase'
import { readE2eEnv } from './env'

export const createE2eDatabase = async (): Promise<() => Promise<void>> => {
  const { adminDatabaseUrl, databaseName } = readE2eEnv()
  const { drop } = await createTestDatabase(adminDatabaseUrl, databaseName)
  return drop
}
