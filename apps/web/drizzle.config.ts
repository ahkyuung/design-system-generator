import { defineConfig } from 'drizzle-kit'

import { assertLocalDatabaseUrl, LOCAL_DEV_DATABASE_URL } from './src/test/localDatabase'

// 원격 주소면 여기서 멈춤. 원격 적용은 사람이 함
const databaseUrl = process.env.DATABASE_URL ?? LOCAL_DEV_DATABASE_URL
assertLocalDatabaseUrl(databaseUrl)

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/server/db/schema.ts',
  out: './drizzle',
  dbCredentials: { url: databaseUrl },
})
