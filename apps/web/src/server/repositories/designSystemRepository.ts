import 'server-only'

import { eq } from 'drizzle-orm'

import type { Nullable } from '@/lib/types'

import { getDb } from '../db/client'
import { designSystems } from '../db/schema'
import type { INewDesignSystem, IStoredDesignSystem } from './designSystem.interface'

type TDesignSystemRow = typeof designSystems.$inferSelect

const toStoredDesignSystem = (row: TDesignSystemRow): IStoredDesignSystem => ({
  id: row.id,
  input: row.input,
  generatorMajor: row.generatorMajor,
  createdAt: row.createdAt,
})

export const findDesignSystem = async (id: string): Promise<Nullable<IStoredDesignSystem>> => {
  const [row] = await getDb().select().from(designSystems).where(eq(designSystems.id, id)).limit(1)
  return row ? toStoredDesignSystem(row) : null
}

export const saveDesignSystem = async (designSystem: INewDesignSystem): Promise<boolean> => {
  const inserted = await getDb()
    .insert(designSystems)
    .values({ id: designSystem.id, input: designSystem.input, generatorMajor: designSystem.generatorMajor })
    .onConflictDoNothing({ target: designSystems.id })
    .returning({ id: designSystems.id })
  return inserted.length > 0
}
