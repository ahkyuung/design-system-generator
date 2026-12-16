import { afterAll, inject, vi } from 'vitest'

import { closeDb } from '@/server/db/client'

import { TEST_ALLOWED_ORIGIN, TEST_SITE_URL } from '../testEnv'

vi.stubEnv('DATABASE_URL', inject('databaseUrl'))
vi.stubEnv('ALLOWED_ORIGINS', TEST_ALLOWED_ORIGIN)
vi.stubEnv('NEXT_PUBLIC_SITE_URL', TEST_SITE_URL)

afterAll(async () => {
  await closeDb()
})
