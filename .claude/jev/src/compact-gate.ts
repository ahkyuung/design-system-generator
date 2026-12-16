// PreCompact의 stdout은 압축 요약 지시로 쓰이므로 stdout 출력 금지
import type { THookInput } from './lib/io.ts'
import { getString, readJsonFile, runHook, writeJsonFile } from './lib/io.ts'
import { appendLog, readLogTail } from './lib/log.ts'
import { getLedgerPath, getProgressPath } from './lib/paths.ts'

export const LEDGER_DECISIONS = 20
const ROUTER_TAIL_LINES = 200
const DECISION_FIELDS = ['ts', 'mode', 'kind', 'complexity', 'model', 'effort', 'confidence', 'fallbackReason'] as const

export interface ILedger {
  savedAt: string
  trigger?: string
  sessionId?: string
  progress: unknown
  routerDecisions: Record<string, unknown>[]
}

export const summarizeDecisions = (records: readonly Record<string, unknown>[], count: number = LEDGER_DECISIONS): Record<string, unknown>[] =>
  records
    .filter(record => record.skipped !== true && typeof record.mode === 'string')
    .slice(-count)
    .map(record => Object.fromEntries(DECISION_FIELDS.filter(field => record[field] !== undefined).map(field => [field, record[field]])))

export const buildLedger = (root: string, input: THookInput | null, now: Date = new Date()): ILedger => ({
  savedAt: now.toISOString(),
  trigger: getString(input?.trigger),
  sessionId: getString(input?.session_id),
  progress: readJsonFile(getProgressPath(root)) ?? null,
  routerDecisions: summarizeDecisions(readLogTail(root, 'router', ROUTER_TAIL_LINES)),
})

export const handlePreCompact = (input: THookInput | null, root: string): null => {
  const ledger = buildLedger(root, input)
  writeJsonFile(getLedgerPath(root), ledger)
  appendLog(root, 'compact', {
    event: 'save',
    sessionId: ledger.sessionId,
    hasProgress: ledger.progress !== null,
    decisions: ledger.routerDecisions.length,
  })
  return null
}

if (import.meta.main) {
  await runHook('compact-gate', handlePreCompact)
}
