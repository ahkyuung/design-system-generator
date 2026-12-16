import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

import { logError } from './log.ts'
import { getRepoRoot } from './paths.ts'

export type THookInput = Record<string, unknown>

export type THookResult = Record<string, unknown> | string | null | undefined

export const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

export const getString = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined)

export const readStdin = async (stream: NodeJS.ReadableStream = process.stdin): Promise<string> => {
  if ('isTTY' in stream && stream.isTTY) return ''
  const chunks: Buffer[] = []
  for await (const chunk of stream) chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk)
  return Buffer.concat(chunks).toString('utf8')
}

export const parseHookInput = (raw: string): THookInput | null => {
  if (!raw.trim()) return null
  try {
    const parsed: unknown = JSON.parse(raw)
    return isRecord(parsed) ? parsed : null
  } catch {
    return null
  }
}

export const writeResult = (result: THookResult): void => {
  if (result === null || result === undefined) return
  process.stdout.write(typeof result === 'string' ? result : JSON.stringify(result))
}

export const readJsonFile = (path: string): unknown => {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return undefined
  }
}

export const writeJsonFile = (path: string, value: unknown): void => {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`)
}

export const runHook = async (
  hook: string,
  handler: (input: THookInput | null, root: string) => Promise<THookResult> | THookResult
): Promise<void> => {
  const root = getRepoRoot()
  try {
    const input = parseHookInput(await readStdin())
    writeResult(await handler(input, root))
  } catch (error) {
    logError(root, hook, error)
  }
  process.exitCode = 0
}
