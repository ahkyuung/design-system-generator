import type { IJudgeOptions, TJudgeResult } from './judge/index.ts'
import { judge } from './judge/index.ts'
import type { TFetch } from './judge/jev.ts'
import { KIND_HINTS } from './judge/rubric.ts'
import type { THookInput } from './lib/io.ts'
import { getString, runHook } from './lib/io.ts'
import { appendLog } from './lib/log.ts'
import { saveLastJudgement } from './lib/state.ts'

export const MIN_PROMPT_CHARS = 8

export const ADVISORY_NOTE = '권고일 뿐, orchestration.md 기준 우선'

export const shouldSkipPrompt = (prompt: string): boolean => {
  const trimmed = prompt.trim()
  return trimmed.length < MIN_PROMPT_CHARS || trimmed.startsWith('/')
}

export const buildRouterContext = (result: TJudgeResult): string => {
  if (result.mode === 'claude') return result.rubric
  const { kind, complexity, model, effort, confidence } = result.judgement
  const hint = KIND_HINTS[kind]
  const docs = hint.docs.length > 0 ? hint.docs.join(', ') : '없음'
  return [
    `[jev 라우터] 작업 종류 ${kind} · 복잡도 ${complexity} · 권장 ${model}/${effort} (신뢰도 ${confidence.toFixed(2)})`,
    `AGENTS.md 행: ${hint.row} → ${docs}`,
    ADVISORY_NOTE,
  ].join('\n')
}

export interface IRouterDeps {
  root: string
  env?: NodeJS.ProcessEnv
  fetchImpl?: TFetch
  timeoutMs?: number
}

export const handleUserPrompt = async (input: THookInput | null, deps: IRouterDeps): Promise<Record<string, unknown> | null> => {
  const prompt = getString(input?.prompt) ?? ''
  const sessionId = getString(input?.session_id)
  if (shouldSkipPrompt(prompt)) {
    appendLog(deps.root, 'router', { sessionId, skipped: true, promptChars: prompt.trim().length })
    return null
  }
  const options: IJudgeOptions = { root: deps.root, env: deps.env, fetchImpl: deps.fetchImpl, timeoutMs: deps.timeoutMs }
  const result = await judge(prompt, options)
  const at = new Date().toISOString()
  if (result.mode === 'jev') {
    saveLastJudgement(deps.root, { mode: 'jev', sessionId, judgement: result.judgement, at })
    appendLog(deps.root, 'router', { sessionId, mode: 'jev', hasKey: true, promptChars: prompt.length, ...result.judgement })
  } else {
    saveLastJudgement(deps.root, { mode: 'claude', sessionId, at })
    appendLog(deps.root, 'router', {
      sessionId,
      mode: 'claude',
      hasKey: result.hasKey,
      fallbackReason: result.fallbackReason,
      promptChars: prompt.length,
    })
  }
  return { hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: buildRouterContext(result) } }
}

if (import.meta.main) {
  await runHook('router', (input, root) => handleUserPrompt(input, { root }))
}
