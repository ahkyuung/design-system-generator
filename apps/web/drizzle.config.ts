import { defineConfig } from 'drizzle-kit'

import { resolveMigrationDatabaseUrl, toMigrationCredentials } from './src/server/db/migrationTarget'

const databaseUrl = resolveMigrationDatabaseUrl({ env: process.env, isInteractive: process.stdin.isTTY === true })

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/server/db/schema.ts',
  out: './drizzle',
  dbCredentials: toMigrationCredentials(databaseUrl, { DATABASE_CA_CERT: process.env.DATABASE_CA_CERT }),
})
