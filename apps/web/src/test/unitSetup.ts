import { vi } from 'vitest'

import { TEST_ALLOWED_ORIGIN, TEST_SITE_URL } from './testEnv'

vi.stubEnv('DATABASE_URL', 'postgres://postgres:postgres@localhost:54329/dsg_unit_tests_do_not_use_db')
vi.stubEnv('ALLOWED_ORIGINS', TEST_ALLOWED_ORIGIN)
vi.stubEnv('NEXT_PUBLIC_SITE_URL', TEST_SITE_URL)
