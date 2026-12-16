import { defineConfig } from 'drizzle-kit'

import { resolveMigrationDatabaseUrl } from './src/server/db/migrationTarget'

const databaseUrl = resolveMigrationDatabaseUrl({ env: process.env, isInteractive: process.stdin.isTTY === true })

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/server/db/schema.ts',
  out: './drizzle',
  dbCredentials: { url: databaseUrl },
})
