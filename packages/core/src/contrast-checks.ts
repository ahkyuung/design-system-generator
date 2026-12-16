import type { IOklch } from './color/color.interface'
import { getContrastRatio } from './color/contrast'
import { quantizeOklchInSrgbGamut } from './color/gamut'
import { formatOklch } from './color/oklch'
import {
  ADJUST_L_STEP,
  CONTRAST_PAIRS,
  LIGHT_COUNTERPART_MIN_L,
  MAX_ADJUST_ROUNDS,
  MAX_L_SHIFT,
  RATIO_FORMAT_DIGITS,
} from './contrast-checks.constant'
import type { ICheckAndAdjustResult, IContrastCheckResult, IContrastPair } from './contrast-checks.interface'
import type { ITokenSet, TModeTokens } from './tokens'
import type { TMode, TTokenName } from './tokens.constant'
import { CORE_TOKEN_NAMES, FINANCE_TOKEN_NAMES, MODES } from './tokens.constant'

const TOKEN_NAMES = [...CORE_TOKEN_NAMES, ...FINANCE_TOKEN_NAMES] as const

// 0.01을 여러 번 더한 L은 부동소수점 오차로 0.40을 조금 넘을 수 있어 한계 초과로 보지 않음
const L_SHIFT_TOLERANCE = 1e-9

interface ICheckTarget {
  pair: IContrastPair
  mode: TMode
}

interface IAdjustment {
  token: TTokenName
  color: IOklch
}

const RATIO_SCALE = 10 ** RATIO_FORMAT_DIGITS

/** 반올림하면 4.497 미달이 4.5로 보여 판정과 어긋나므로 버림 */
export const roundRatio = (ratio: number): number => {
  const floored = Math.floor(ratio * RATIO_SCALE) / RATIO_SCALE
  // 곱셈 오차로 기준 바로 아래 값이 올라가 버려지지 않게 함
  return floored > ratio ? (Math.floor(ratio * RATIO_SCALE) - 1) / RATIO_SCALE : floored
}

const copyColor = (color: Readonly<IOklch>): IOklch => ({ l: color.l, c: color.c, h: color.h })

const isSameColor = (a: Readonly<IOklch>, b: Readonly<IOklch>) => a.l === b.l && a.c === b.c && a.h === b.h

const copyModeTokens = (modeTokens: Readonly<TModeTokens>): TModeTokens => {
  const copied: TModeTokens = { ...modeTokens }
  for (const name of TOKEN_NAMES) {
    const color = copied[name]
    if (color) copied[name] = copyColor(color)
  }
  return copied
}

const getColor = (modeTokens: Readonly<TModeTokens>, name: TTokenName): IOklch | undefined => modeTokens[name]

const getPairRatio = (modeTokens: Readonly<TModeTokens>, pair: Readonly<IContrastPair>): number | null => {
  const foreground = getColor(modeTokens, pair.foreground)
  const background = getColor(modeTokens, pair.background)
  return foreground && background ? getContrastRatio(foreground, background) : null
}

const getMovedToken = (pair: Readonly<IContrastPair>, fixedForeground: ReadonlySet<TTokenName>): TTokenName =>
  fixedForeground.has(pair.foreground) ? pair.background : pair.foreground

/** 앞 회차에서 줄어든 C가 쌓이지 않게 원래 색의 C에서 줄임 */
const findAdjustment = (
  target: Readonly<ICheckTarget>,
  working: Readonly<TModeTokens>,
  original: Readonly<TModeTokens>,
  fixedForeground: ReadonlySet<TTokenName>
): IAdjustment | null => {
  const { pair } = target
  // 같은 토큰끼리의 쌍은 어느 쪽을 옮겨도 대비가 1
  if (pair.foreground === pair.background) return null
  const movedToken = getMovedToken(pair, fixedForeground)
  const counterpartToken = movedToken === pair.foreground ? pair.background : pair.foreground
  const start = getColor(working, movedToken)
  const counterpart = getColor(working, counterpartToken)
  const origin = getColor(original, movedToken)
  if (!start || !counterpart || !origin) return null
  const direction = counterpart.l >= LIGHT_COUNTERPART_MIN_L ? -1 : 1
  // L이 0.01씩 바뀌고 0.40 한계나 0·1 끝에서 멈추므로 반복은 유한
  for (let step = 1; ; step += 1) {
    const l = Math.min(1, Math.max(0, start.l + direction * step * ADJUST_L_STEP))
    if (Math.abs(l - origin.l) > MAX_L_SHIFT + L_SHIFT_TOLERANCE) return null
    const candidate = quantizeOklchInSrgbGamut({ l, c: origin.c, h: origin.h })
    if (getContrastRatio(candidate, counterpart) >= pair.required) return { token: movedToken, color: candidate }
    if (l === 0 || l === 1) return null
  }
}

const findChangedToken = (
  pair: Readonly<IContrastPair>,
  working: Readonly<TModeTokens>,
  original: Readonly<TModeTokens>,
  fixedForeground: ReadonlySet<TTokenName>
): TTokenName | null => {
  const movedToken = getMovedToken(pair, fixedForeground)
  const otherToken = movedToken === pair.foreground ? pair.background : pair.foreground
  for (const token of [movedToken, otherToken]) {
    const before = getColor(original, token)
    const after = getColor(working, token)
    if (before && after && !isSameColor(before, after)) return token
  }
  return null
}

/** 다른 쌍 보정으로 토큰이 바뀌어도 처음부터 통과했으면 `pass`. 미달이어도 옮긴 사실은 남김 (P-03) */
const createCheckResult = (
  target: Readonly<ICheckTarget>,
  working: Readonly<TModeTokens>,
  original: Readonly<TModeTokens>,
  fixedForeground: ReadonlySet<TTokenName>,
  isSelfAdjusted: boolean
): IContrastCheckResult => {
  const { pair, mode } = target
  const initialRatio = getPairRatio(original, pair) ?? 0
  const finalRatio = getPairRatio(working, pair) ?? 0
  const changedToken = findChangedToken(pair, working, original, fixedForeground)
  const before = changedToken ? getColor(original, changedToken) : undefined
  const after = changedToken ? getColor(working, changedToken) : undefined
  const change = changedToken && before && after ? { adjustedToken: changedToken, from: formatOklch(before), to: formatOklch(after) } : null
  const base = { foreground: pair.foreground, background: pair.background, mode, required: pair.required, ratio: roundRatio(finalRatio) }

  if (finalRatio < pair.required) {
    if (pair.level === 'warn') {
      return { ...base, status: 'warn', adjusted: false, ...change }
    }
    return { ...base, status: 'fail', adjusted: false, ...change, initialRatio: roundRatio(initialRatio) }
  }
  if (change && (initialRatio < pair.required || isSelfAdjusted)) {
    return { ...base, status: 'adjusted', adjusted: true, ...change, initialRatio: roundRatio(initialRatio) }
  }
  return { ...base, status: 'pass', adjusted: false }
}

export const checkAndAdjust = (tokens: Readonly<ITokenSet>, pairs: readonly IContrastPair[] = CONTRAST_PAIRS): ICheckAndAdjustResult => {
  const working: Record<TMode, TModeTokens> = { light: copyModeTokens(tokens.light), dark: copyModeTokens(tokens.dark) }
  const targets: ICheckTarget[] = pairs.flatMap(pair => MODES.filter(mode => getPairRatio(tokens[mode], pair) !== null).map(mode => ({ pair, mode })))
  const selfAdjustedTargets = new Set<ICheckTarget>()

  const isFailing = (target: Readonly<ICheckTarget>) => {
    const ratio = getPairRatio(working[target.mode], target.pair)
    return target.pair.level === 'error' && ratio !== null && ratio < target.pair.required
  }

  for (let round = 0; round < MAX_ADJUST_ROUNDS && targets.some(isFailing); round += 1) {
    for (const target of targets) {
      if (!isFailing(target)) continue
      const adjustment = findAdjustment(target, working[target.mode], tokens[target.mode], tokens.fixedForeground)
      if (!adjustment) continue
      working[target.mode][adjustment.token] = adjustment.color
      selfAdjustedTargets.add(target)
    }
  }

  const checks = targets.map(target =>
    createCheckResult(target, working[target.mode], tokens[target.mode], tokens.fixedForeground, selfAdjustedTargets.has(target))
  )
  return {
    tokens: { light: working.light, dark: working.dark, radius: tokens.radius, fixedForeground: new Set(tokens.fixedForeground) },
    report: { passed: !checks.some(check => check.status === 'fail'), checks },
  }
}
