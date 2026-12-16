import { findJevKey, isPromptSendingEnabled } from '../lib/env.ts'
import { judgeWithClaude } from './claude.ts'
import type { TFetch, TJevFailure } from './jev.ts'
import { judgeWithJev } from './jev.ts'
import type { IJudgement } from './rubric.ts'

export type TJudgeMode = 'jev' | 'claude'

export type TFallbackReason = 'no-key' | 'not-opted-in' | TJevFailure

export interface IJevResult {
  mode: 'jev'
  judgement: IJudgement
}

export interface IClaudeResult {
  mode: 'claude'
  rubric: string
  hasKey: boolean
  fallbackReason: TFallbackReason
}

export type TJudgeResult = IJevResult | IClaudeResult

export interface IJudgeOptions {
  root: string
  env?: NodeJS.ProcessEnv
  fetchImpl?: TFetch
  timeoutMs?: number
}

export const judge = async (prompt: string, options: IJudgeOptions): Promise<TJudgeResult> => {
  const { key } = findJevKey(options.root, options.env)
  if (!key) return { mode: 'claude', rubric: judgeWithClaude(), hasKey: false, fallbackReason: 'no-key' }
  if (!isPromptSendingEnabled(options.env)) return { mode: 'claude', rubric: judgeWithClaude(), hasKey: true, fallbackReason: 'not-opted-in' }
  const outcome = await judgeWithJev(prompt, key, { fetchImpl: options.fetchImpl, timeoutMs: options.timeoutMs })
  if (outcome.judgement) return { mode: 'jev', judgement: outcome.judgement }
  return { mode: 'claude', rubric: judgeWithClaude(), hasKey: true, fallbackReason: outcome.failure ?? 'error' }
}

export const getJudgeMode = (root: string, env?: NodeJS.ProcessEnv): TJudgeMode =>
  findJevKey(root, env).key && isPromptSendingEnabled(env) ? 'jev' : 'claude'
