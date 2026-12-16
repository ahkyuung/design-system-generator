import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

import { handlePreCompact } from '../src/compact-gate.ts'
import { buildLedgerSummary, handleCompactRestore } from '../src/compact-restore.ts'
import { readJsonFile } from '../src/lib/io.ts'
import { appendLog } from '../src/lib/log.ts'
import { buildSessionContext } from '../src/session-start.ts'
import { makeTempRoot } from './helpers.ts'

const FIXTURE_PROGRESS = join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'progress.json')

describe('compact-gate / compact-restore', () => {
  it('progress.json과 최근 판정 20건을 ledger에 저장하고 되살린다', () => {
    const root = makeTempRoot()
    mkdirSync(join(root, '.harness'), { recursive: true })
    copyFileSync(FIXTURE_PROGRESS, join(root, '.harness', 'progress.json'))
    for (let index = 0; index < 25; index += 1) appendLog(root, 'router', { mode: 'claude', hasKey: false, fallbackReason: 'no-key' })
    appendLog(root, 'router', { skipped: true })
    appendLog(root, 'router', { mode: 'jev', hasKey: true, kind: 'feature', complexity: 'complex', model: 'opus', effort: 'high', confidence: 0.8 })

    assert.equal(handlePreCompact({ trigger: 'auto', session_id: 's1' }, root), null)
    const ledger = readJsonFile(join(root, '.harness', 'ledger.json')) as { progress: { task: string }; routerDecisions: unknown[]; trigger: string }
    assert.equal(ledger.progress.task, 'T2')
    assert.equal(ledger.routerDecisions.length, 20)
    assert.equal(ledger.trigger, 'auto')

    const output = handleCompactRestore({ source: 'compact' }, root)
    const context = String((output?.hookSpecificOutput as Record<string, unknown>).additionalContext)
    assert.match(context, /태스크 T2 · core: 입력과 팔레트 · 브랜치 feat\/t2-core-input-palette/)
    assert.match(context, /\[x\] hex → OKLCH/)
    assert.match(context, /\[ \] 무채색 입력 PAL-05/)
    assert.match(context, /다음 단계: PAL-05 테스트 작성 → yarn typecheck/)
    assert.match(context, /최근 jev 판정: feature\/complex → opus\/high/)
  })

  it('progress가 없어도 ledger를 쓰고, ledger가 없으면 복원 출력이 없다', () => {
    const root = makeTempRoot()
    assert.equal(handleCompactRestore({}, root), null)
    handlePreCompact(null, root)
    assert.match(buildLedgerSummary(readJsonFile(join(root, '.harness', 'ledger.json'))) ?? '', /진행 기록\(\.harness\/progress\.json\) 없음/)
  })
})

describe('session-start', () => {
  it('모드 한 줄, refactor 브랜치면 지침 위치', () => {
    assert.equal(buildSessionContext('claude', 'main').split('\n').length, 1)
    assert.match(buildSessionContext('jev'), /판정 모드: jev/)
    assert.match(buildSessionContext('claude', 'refactor/split-outputs'), /agents\/guides\/refactoring\/README\.md/)
  })
})
