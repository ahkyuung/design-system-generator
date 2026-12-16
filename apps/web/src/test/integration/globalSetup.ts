import { randomBytes } from 'node:crypto'
import type { TestProject } from 'vitest/node'

import { assertLocalDatabaseUrl, LOCAL_ADMIN_DATABASE_URL } from '../localDatabase'
import { createTestDatabase } from '../testDatabase'

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string
  }
}

export default async function setup(project: TestProject) {
  const adminUrl = process.env.DATABASE_URL ?? LOCAL_ADMIN_DATABASE_URL
  assertLocalDatabaseUrl(adminUrl)
  const { databaseUrl, drop } = await createTestDatabase(adminUrl, `dsg_test_${randomBytes(6).toString('hex')}`)
  project.provide('databaseUrl', databaseUrl)

  return drop
}
