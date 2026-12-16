import { appendFileSync, mkdirSync, readFileSync, renameSync, statSync } from 'node:fs'
import { join } from 'node:path'

import { getLogsDir } from './paths.ts'

export const MAX_LOG_BYTES = 5 * 1024 * 1024

const getLogPath = (root: string, name: string): string => join(getLogsDir(root), `${name}.jsonl`)

const rotateIfLarge = (path: string): void => {
  try {
    if (statSync(path).size > MAX_LOG_BYTES) renameSync(path, path.replace(/\.jsonl$/, '.1.jsonl'))
  } catch {}
}

/** 로그 실패가 훅을 막지 않게 예외를 삼킴 */
export const appendLog = (root: string, name: string, record: Record<string, unknown>): void => {
  try {
    mkdirSync(getLogsDir(root), { recursive: true })
    const path = getLogPath(root, name)
    rotateIfLarge(path)
    appendFileSync(path, `${JSON.stringify({ ts: new Date().toISOString(), ...record })}\n`)
  } catch {}
}

export const logError = (root: string, hook: string, error: unknown): void => {
  const message = error instanceof Error ? error.message : String(error)
  const stack = error instanceof Error ? error.stack?.split('\n').slice(0, 4).join('\n') : undefined
  appendLog(root, 'errors', { hook, message, stack })
}

export const readLogTail = (root: string, name: string, count: number): Record<string, unknown>[] => {
  try {
    const lines = readFileSync(getLogPath(root, name), 'utf8').split('\n').filter(Boolean).slice(-count)
    const records: Record<string, unknown>[] = []
    for (const line of lines) {
      try {
        const parsed: unknown = JSON.parse(line)
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) records.push(parsed as Record<string, unknown>) // 위에서 객체임을 확인함
      } catch {}
    }
    return records
  } catch {
    return []
  }
}
