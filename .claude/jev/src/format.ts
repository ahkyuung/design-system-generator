import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { extname, isAbsolute, join, relative, resolve } from 'node:path'

import type { THookInput } from './lib/io.ts'
import { getString, isRecord, runHook } from './lib/io.ts'
import { appendLog } from './lib/log.ts'

export const BIOME_EXTENSIONS = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.mts', '.cts', '.json', '.jsonc', '.css']

const BIOME_TIMEOUT_MS = 8000

export const isBiomeTarget = (filePath: string): boolean => BIOME_EXTENSIONS.includes(extname(filePath).toLowerCase())

export const toRepoRelative = (root: string, filePath: string): string | undefined => {
  const absolute = isAbsolute(filePath) ? filePath : resolve(root, filePath)
  const rel = relative(root, absolute)
  return rel && !rel.startsWith('..') && !isAbsolute(rel) ? rel : undefined
}

export const handleFormat = (input: THookInput | null, root: string): null => {
  if (!input || !isRecord(input.tool_input)) return null
  const filePath = getString(input.tool_input.file_path)
  if (!filePath || !isBiomeTarget(filePath)) return null
  const rel = toRepoRelative(root, filePath)
  const biome = join(root, 'node_modules', '.bin', 'biome')
  if (!rel || !existsSync(biome) || !existsSync(join(root, rel))) return null
  const result = spawnSync(biome, ['check', '--write', '--no-errors-on-unmatched', '--files-ignore-unknown=true', rel], {
    cwd: root,
    encoding: 'utf8',
    timeout: BIOME_TIMEOUT_MS,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  appendLog(root, 'format', { file: rel, status: result.status, timedOut: result.error !== undefined })
  return null
}

if (import.meta.main) {
  await runHook('format', handleFormat)
}
