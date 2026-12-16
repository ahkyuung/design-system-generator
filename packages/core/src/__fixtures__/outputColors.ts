import type { IOklch } from '../color/color.interface'
import type { TMode } from '../tokens.constant'

const OKLCH_TEXT_PATTERN = /^oklch\((\S+) (\S+) (\S+)\)$/

export const parseOklch = (text: string): IOklch => {
  const match = OKLCH_TEXT_PATTERN.exec(text)
  if (!match) throw new Error(`oklch 문자열이 아닙니다: ${text}`)
  return { l: Number(match[1]), c: Number(match[2]), h: Number(match[3]) }
}

const readBlockColors = (css: string, selector: string): Record<string, IOklch> => {
  const start = css.indexOf(`${selector} {\n`)
  if (start === -1) throw new Error(`블록이 없습니다: ${selector}`)
  const body = css.slice(start, css.indexOf('\n}', start))
  const declarations = [...body.matchAll(/^ {2}--([\w-]+): (oklch\([^)]*\));$/gm)]
  return Object.fromEntries(declarations.map(([, name = '', value = '']) => [name, parseOklch(value)]))
}

export const readThemeCssColors = (css: string): Record<TMode, Record<string, IOklch>> => ({
  light: readBlockColors(css, ':root'),
  dark: readBlockColors(css, '.dark'),
})
