import 'server-only'

import { createHash } from 'node:crypto'

export const sha256Hex = async (text: string): Promise<string> => createHash('sha256').update(text, 'utf8').digest('hex')
