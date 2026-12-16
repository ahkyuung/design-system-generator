import { createE2eDatabase } from './db'

export default async function globalSetup() {
  return createE2eDatabase()
}
