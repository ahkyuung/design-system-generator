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

export type THookFailure = 'error' | 'timeout'

export interface IHookOptions {
  onFailure?: (failure: THookFailure) => THookResult
  deadlineMs?: number
}

export interface IHookRuntime {
  root: string
  readInput: () => Promise<string>
  write: (result: THookResult) => void
}

export const executeHook = async (
  hook: string,
  handler: (input: THookInput | null, root: string) => Promise<THookResult> | THookResult,
  runtime: IHookRuntime,
  options: IHookOptions = {}
): Promise<void> => {
  const { root } = runtime
  let timer: NodeJS.Timeout | undefined
  const deadline =
    options.deadlineMs === undefined
      ? undefined
      : new Promise<'timeout'>(resolve => {
          timer = setTimeout(() => resolve('timeout'), options.deadlineMs)
        })
  const work = (async (): Promise<THookResult> => handler(parseHookInput(await runtime.readInput()), root))()
  try {
    const result = await (deadline ? Promise.race([work, deadline]) : work)
    if (result === 'timeout') {
      logError(root, hook, new Error(`deadline ${options.deadlineMs}ms`))
      runtime.write(options.onFailure?.('timeout'))
    } else runtime.write(result)
  } catch (error) {
    logError(root, hook, error)
    runtime.write(options.onFailure?.('error'))
  } finally {
    clearTimeout(timer)
  }
}

export const runHook = async (
  hook: string,
  handler: (input: THookInput | null, root: string) => Promise<THookResult> | THookResult,
  options: IHookOptions = {}
): Promise<void> => {
  await executeHook(hook, handler, { root: getRepoRoot(), readInput: () => readStdin(), write: writeResult }, options)
  process.exitCode = 0
  // 시간 초과 뒤 남은 요청이 프로세스를 붙잡지 않게 출력이 다 나간 뒤 종료
  if (options.deadlineMs !== undefined) process.stdout.write('', () => process.exit(0))
}
