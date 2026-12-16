import type { THookInput } from './lib/io.ts'
import { getString, isRecord, readJsonFile, runHook } from './lib/io.ts'
import { appendLog } from './lib/log.ts'
import { getLedgerPath } from './lib/paths.ts'

const MAX_CHECKLIST = 15
const MAX_NEXT_STEPS = 8

const describeProgress = (progress: Record<string, unknown>): string[] => {
  const lines: string[] = []
  const head = [
    getString(progress.task) ? `태스크 ${getString(progress.task)}` : undefined,
    getString(progress.title),
    getString(progress.branch) ? `브랜치 ${getString(progress.branch)}` : undefined,
  ].filter(Boolean)
  if (head.length > 0) lines.push(`- ${head.join(' · ')}`)
  if (Array.isArray(progress.specIds) && progress.specIds.length > 0) lines.push(`- 스펙 ID: ${progress.specIds.join(', ')}`)
  if (Array.isArray(progress.checklist)) {
    const items = progress.checklist.filter(isRecord).slice(0, MAX_CHECKLIST)
    if (items.length > 0) lines.push('- 완료 조건:', ...items.map(item => `  [${item.done === true ? 'x' : ' '}] ${getString(item.text) ?? ''}`))
  }
  if (Array.isArray(progress.nextSteps) && progress.nextSteps.length > 0) {
    lines.push(`- 다음 단계: ${progress.nextSteps.slice(0, MAX_NEXT_STEPS).map(String).join(' → ')}`)
  }
  return lines
}

export const buildLedgerSummary = (ledger: unknown): string | null => {
  if (!isRecord(ledger)) return null
  const lines = [`[jev 복원] 압축 전 진행 기록 (.harness/ledger.json, ${getString(ledger.savedAt) ?? '시각 미상'})`]
  if (isRecord(ledger.progress)) lines.push(...describeProgress(ledger.progress))
  else lines.push('- 진행 기록(.harness/progress.json) 없음')
  const decisions = Array.isArray(ledger.routerDecisions) ? ledger.routerDecisions.filter(isRecord) : []
  const lastJev = [...decisions].reverse().find(decision => decision.mode === 'jev')
  if (lastJev) {
    lines.push(
      `- 최근 jev 판정: ${String(lastJev.kind)}/${String(lastJev.complexity)} → ${String(lastJev.model)}/${String(lastJev.effort)} (기록 ${decisions.length}건)`
    )
  } else if (decisions.length > 0) {
    lines.push(`- 최근 판정 ${decisions.length}건 모두 claude 모드`)
  }
  lines.push('진행 기록 정본은 .harness/progress.json이다(workflow.md §3). 이어서 작업하기 전에 갱신 상태를 확인한다.')
  return lines.join('\n')
}

export const handleCompactRestore = (input: THookInput | null, root: string): Record<string, unknown> | null => {
  const summary = buildLedgerSummary(readJsonFile(getLedgerPath(root)))
  appendLog(root, 'compact', { event: 'restore', sessionId: getString(input?.session_id), restored: summary !== null })
  if (!summary) return null
  return { hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: summary } }
}

if (import.meta.main) {
  await runHook('compact-restore', handleCompactRestore)
}
