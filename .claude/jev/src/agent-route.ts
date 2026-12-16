// permissionDecision 없이 updatedInput만 반환. 승인 여부는 평소 권한 규칙이 결정
import { MODELS } from './judge/rubric.ts'
import type { THookInput } from './lib/io.ts'
import { getString, isRecord, runHook } from './lib/io.ts'
import { appendLog } from './lib/log.ts'
import type { ILastJudgement } from './lib/state.ts'
import { loadLastJudgement } from './lib/state.ts'

export const DEFAULT_MODEL = 'sonnet'
export const EFFORT_CAP = 'high'
export const MODEL_ID_INSTRUCTION = '보고 첫 줄에 실제 모델 ID를 적는다.'

const OVER_CAP_EFFORTS = ['xhigh', 'max']
const MODEL_ID_PATTERN = /모델\s*ID|model\s*id/i

/** fork는 부모 모델을 쓰고 model 지정을 무시하므로 채우지 않음 */
const NO_MODEL_SUBAGENTS = ['fork']

export interface IAgentRouteResult {
  updatedInput: Record<string, unknown>
  changes: string[]
}

export const pickModel = (last: ILastJudgement | null, sessionId?: string): string => {
  if (!last || last.mode !== 'jev' || !last.judgement) return DEFAULT_MODEL
  if (sessionId && last.sessionId && last.sessionId !== sessionId) return DEFAULT_MODEL
  const model = last.judgement.model
  return (MODELS as readonly string[]).includes(model) ? model : DEFAULT_MODEL
}

export const routeAgentInput = (toolInput: Record<string, unknown>, last: ILastJudgement | null, sessionId?: string): IAgentRouteResult | null => {
  const updatedInput: Record<string, unknown> = { ...toolInput }
  const changes: string[] = []

  const currentModel = getString(toolInput.model)?.trim()
  const subagentType = getString(toolInput.subagent_type)
  if (!currentModel && !NO_MODEL_SUBAGENTS.includes(subagentType ?? '')) {
    updatedInput.model = pickModel(last, sessionId)
    changes.push(`model=${String(updatedInput.model)}`)
  }

  // effort는 공식 입력 스키마에 없는 필드라 들어올 때만 상한 적용
  const model = getString(updatedInput.model) ?? ''
  const effort = getString(toolInput.effort)
  if (model.toLowerCase().includes('opus') && effort && OVER_CAP_EFFORTS.includes(effort)) {
    updatedInput.effort = EFFORT_CAP
    changes.push(`effort ${effort}→${EFFORT_CAP}`)
  }

  const prompt = getString(toolInput.prompt)
  if (prompt !== undefined && !MODEL_ID_PATTERN.test(prompt)) {
    updatedInput.prompt = `${prompt.trimEnd()}\n\n${MODEL_ID_INSTRUCTION}`
    changes.push('prompt+modelId')
  }

  return changes.length > 0 ? { updatedInput, changes } : null
}

export const handleAgentTool = (input: THookInput | null, root: string): Record<string, unknown> | null => {
  if (!input || !isRecord(input.tool_input)) return null
  const sessionId = getString(input.session_id)
  const result = routeAgentInput(input.tool_input, loadLastJudgement(root), sessionId)
  appendLog(root, 'agent-route', { sessionId, tool: getString(input.tool_name), changes: result?.changes ?? [] })
  if (!result) return null
  // updatedInput은 입력 전체를 대체하므로 원래 필드를 모두 펼쳐 넣음
  return { hookSpecificOutput: { hookEventName: 'PreToolUse', updatedInput: result.updatedInput } }
}

if (import.meta.main) {
  await runHook('agent-route', handleAgentTool)
}
