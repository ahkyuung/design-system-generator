import type { TCheckStatus, TContrastLevel } from './contrast-checks.constant'
import type { ITokenSet } from './tokens'
import type { TMode, TTokenName } from './tokens.constant'

export interface IContrastPair {
  foreground: TTokenName
  background: TTokenName
  required: number
  level: TContrastLevel
}

export interface IContrastCheckResult {
  foreground: TTokenName
  background: TTokenName
  mode: TMode
  required: number
  ratio: number
  status: TCheckStatus
  adjusted: boolean
  adjustedToken?: TTokenName
  from?: string
  to?: string
  initialRatio?: number
}

export interface IContrastReport {
  passed: boolean
  checks: IContrastCheckResult[]
}

export interface ICheckAndAdjustResult {
  tokens: ITokenSet
  report: IContrastReport
}
