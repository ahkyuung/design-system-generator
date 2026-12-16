import { isRecord } from '../lib/io.ts'
import { redactSecrets } from '../lib/redact.ts'
import type { IJudgement, TComplexity, TTaskKind } from './rubric.ts'
import { COMPLEXITIES, COMPLEXITY_CRITERIA, KIND_DESCRIPTIONS, recommendFor, TASK_KINDS } from './rubric.ts'

export type TFetch = typeof fetch

export const JEV_TIMEOUT_MS = 4000

export const MIN_CONFIDENCE = 0.5

const MAX_STATE_CHARS = 4000

export interface ICallJevOptions {
  fetchImpl?: TFetch
  timeoutMs?: number
}

/** TODO-verify: 공식 문서(https://docs.typesafe.ai/introduction)로 확인하지 못한 형식. 2026-12-16 기준 2차 자료에 맞춤 @see https://docs.aimlapi.com/api-references/decision-models/typesafe/jev */
export const callJev = async (prompt: string, key: string, options: ICallJevOptions = {}): Promise<unknown> => {
  const fetchImpl = options.fetchImpl ?? fetch
  const response = await fetchImpl('https://api.typesafe.ai/v1/systemone', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify({
      state: redactSecrets(prompt).slice(0, MAX_STATE_CHARS),
      questions: {
        kind: { type: 'choice', criteria: KIND_DESCRIPTIONS },
        complexity: {
          type: 'choice',
          criteria: {
            simple: '아래 기준 모두 단순 쪽: 요구가 한 가지, 한 도메인 안, 틀려도 데이터·생성 결과가 상하지 않음, 기존 패턴을 따름',
            complex: `하나라도 복잡 쪽이거나 애매함: ${COMPLEXITY_CRITERIA.join(' / ')}`,
          },
        },
      },
    }),
    signal: AbortSignal.timeout(options.timeoutMs ?? JEV_TIMEOUT_MS),
  })
  if (!response.ok) throw new Error(`jev http ${response.status}`)
  return response.json()
}

interface IChoiceAnswer {
  choice: string
  confidence: number
}

const readChoice = (answers: Record<string, unknown>, name: string): IChoiceAnswer | null => {
  const answer = answers[name]
  if (!isRecord(answer) || typeof answer.choice !== 'string') return null
  if (typeof answer.confidence === 'number') return { choice: answer.choice, confidence: answer.confidence }
  const probability = isRecord(answer.probabilities) ? answer.probabilities[answer.choice] : undefined
  return { choice: answer.choice, confidence: typeof probability === 'number' ? probability : 0 }
}

const isProbability = (value: number): boolean => Number.isFinite(value) && value >= 0 && value <= 1

const isTaskKind = (value: string): value is TTaskKind => (TASK_KINDS as readonly string[]).includes(value)
const isComplexity = (value: string): value is TComplexity => (COMPLEXITIES as readonly string[]).includes(value)

export const parseJevResponse = (body: unknown): IJudgement | null => {
  if (!isRecord(body) || !isRecord(body.answers)) return null
  const kind = readChoice(body.answers, 'kind')
  const complexity = readChoice(body.answers, 'complexity')
  if (!kind || !complexity || !isTaskKind(kind.choice) || !isComplexity(complexity.choice)) return null
  if (!isProbability(kind.confidence) || !isProbability(complexity.confidence)) return null
  const confidence = Math.min(kind.confidence, complexity.confidence)
  return { kind: kind.choice, complexity: complexity.choice, ...recommendFor(kind.choice, complexity.choice), confidence }
}

export type TJevFailure = 'error' | 'malformed' | 'low-confidence'

export interface IJevOutcome {
  judgement?: IJudgement
  failure?: TJevFailure
}

export const judgeWithJev = async (prompt: string, key: string, options: ICallJevOptions = {}): Promise<IJevOutcome> => {
  let body: unknown
  try {
    body = await callJev(prompt, key, options)
  } catch {
    return { failure: 'error' }
  }
  const judgement = parseJevResponse(body)
  if (!judgement) return { failure: 'malformed' }
  if (judgement.confidence < MIN_CONFIDENCE) return { failure: 'low-confidence' }
  return { judgement }
}
