import type { TJudgeMode } from './judge/index.ts'
import { getJudgeMode } from './judge/index.ts'
import { getCurrentBranch } from './lib/git.ts'
import type { THookInput } from './lib/io.ts'
import { getString, runHook } from './lib/io.ts'
import { appendLog } from './lib/log.ts'

export const REFACTOR_GUIDE = 'agents/guides/refactoring/README.md'

export const buildSessionContext = (mode: TJudgeMode, branch?: string): string => {
  const lines = [
    mode === 'jev'
      ? '[jev] 판정 모드: jev (JEV_API_KEY 있음, JEV_SEND_PROMPT=1) — 요청 앞 4000자를 비밀 값을 가려 외부 판정 API로 보내고 작업 종류·모델 권고를 주입한다'
      : '[jev] 판정 모드: claude (JEV_API_KEY 없음 또는 JEV_SEND_PROMPT≠1) — 외부 호출 없이 판단 기준표만 주입, 세션 모델이 판단한다',
  ]
  if (branch?.startsWith('refactor/')) lines.push(`[jev] refactor 브랜치(${branch}): 작업 전에 ${REFACTOR_GUIDE}를 읽고 따른다`)
  return lines.join('\n')
}

export interface ISessionStartDeps {
  env?: NodeJS.ProcessEnv
  getBranch?: (cwd: string) => string | undefined
}

export const handleSessionStart = (input: THookInput | null, root: string, deps: ISessionStartDeps = {}): Record<string, unknown> => {
  const mode = getJudgeMode(root, deps.env)
  const branch = (deps.getBranch ?? getCurrentBranch)(root)
  appendLog(root, 'session', { sessionId: getString(input?.session_id), source: getString(input?.source), mode, hasKey: mode === 'jev', branch })
  return { hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: buildSessionContext(mode, branch) } }
}

if (import.meta.main) {
  await runHook('session-start', (input, root) => handleSessionStart(input, root))
}
