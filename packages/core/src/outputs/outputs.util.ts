import type { IOklch } from '../color/color.interface'
import type { INormalizedInput } from '../input'
import type { TModeTokens } from '../tokens'
import type { TTokenName } from '../tokens.constant'
import { CORE_TOKEN_NAMES, FINANCE_TOKEN_NAMES } from '../tokens.constant'

export const getTokenNames = (input: Readonly<INormalizedInput>): TTokenName[] =>
  input.domain === 'finance' ? [...CORE_TOKEN_NAMES, ...FINANCE_TOKEN_NAMES] : [...CORE_TOKEN_NAMES]

export const getTokenColor = (modeTokens: Readonly<TModeTokens>, name: TTokenName): IOklch => {
  const color = modeTokens[name]
  if (!color) {
    throw new Error(`토큰이 없습니다: ${name}`)
  }
  return color
}

export const toFileContent = (lines: readonly string[]): string => `${lines.join('\n')}\n`
