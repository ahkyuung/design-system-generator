import 'server-only'

import type { INormalizedInput } from '@dsg/core'

import { sql } from 'drizzle-orm'
import { check, integer, jsonb, pgTable, text, timestamp } from 'drizzle-orm/pg-core'

export const designSystems = pgTable(
  'design_systems',
  {
    id: text('id').primaryKey(),
    input: jsonb('input').$type<INormalizedInput>().notNull(),
    generatorMajor: integer('generator_major').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  table => [check('design_systems_id_format', sql`${table.id} ~ '^[0-9a-f]{16}$'`)]
)
