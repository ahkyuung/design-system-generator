import type { TJudgeMode } from '../judge/index.ts'
import type { IJudgement } from '../judge/rubric.ts'
import { isRecord, readJsonFile, writeJsonFile } from './io.ts'
import { getLastJudgementPath } from './paths.ts'

export interface ILastJudgement {
  mode: TJudgeMode
  sessionId?: string
  judgement?: IJudgement
  at: string
}

export const saveLastJudgement = (root: string, value: ILastJudgement): void => {
  try {
    writeJsonFile(getLastJudgementPath(root), value)
  } catch {}
}

export const loadLastJudgement = (root: string): ILastJudgement | null => {
  const value = readJsonFile(getLastJudgementPath(root))
  if (!isRecord(value) || (value.mode !== 'jev' && value.mode !== 'claude') || typeof value.at !== 'string') return null
  return value as unknown as ILastJudgement // 위에서 필수 필드 확인함. judgement 내부는 호출하는 쪽에서 재확인
}
