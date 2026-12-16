import { generate } from '@dsg/core'

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// 앱 자체 테마의 입력. 전역 스타일 머리 주석과 같아야 함 (T-02, WEB-07)
const APP_THEME_INPUT = { brandColor: '#4338ca', name: 'dsg-app', domain: 'finance', priceConvention: 'kr', radius: 'md' } as const

const APP_RESULT = generate(APP_THEME_INPUT)
const GLOBALS_CSS = readFileSync(new URL('./globals.css', import.meta.url), 'utf8')
const APP_DESIGN_RULES: unknown = JSON.parse(readFileSync(new URL('../../design-rules.json', import.meta.url), 'utf8'))

const findGeneratedFile = (path: string) => {
  const file = APP_RESULT.files.find(candidate => candidate.path === path)
  if (!file) throw new Error(`생성 결과에 ${path}가 없습니다`)
  return file.content
}

const readDeclarations = (css: string, opener: string): string[] => {
  const lines = css.split('\n')
  const start = lines.findIndex(line => line.trimEnd() === opener)
  if (start === -1) throw new Error(`${opener}를 찾지 못했습니다`)
  const indent = (lines[start] ?? '').length - (lines[start] ?? '').trimStart().length
  const closer = `${' '.repeat(indent)}}`
  const end = lines.findIndex((line, index) => index > start && line === closer)
  return lines.slice(start + 1, end).map(line => line.trim())
}

describe('앱 테마 globals.css (T-02, WEB-07, WEB-08)', () => {
  const themeCss = findGeneratedFile('src/styles/theme.css')

  it.each([':root {', '.dark {', '@theme inline {'])('%s 블록이 생성된 theme.css와 같다', opener => {
    const appDeclarations = readDeclarations(GLOBALS_CSS, opener)

    expect(appDeclarations).toEqual(readDeclarations(themeCss, opener))
  })

  it('시스템 다크 설정(prefers-color-scheme)의 :root 값이 .dark 블록과 같다', () => {
    const mediaRoot = readDeclarations(GLOBALS_CSS, '  :root {')

    expect(mediaRoot).toEqual(readDeclarations(GLOBALS_CSS, '.dark {'))
  })

  it('custom-variant dark 줄이 생성 결과와 같다', () => {
    const variantLine = themeCss.split('\n').find(line => line.startsWith('@custom-variant'))

    expect(GLOBALS_CSS.split('\n')).toContain(variantLine)
  })
})

describe('앱 검사 설정 design-rules.json (WEB-07)', () => {
  it('생성된 design-rules.json과 같고, shadcn 원본(src/components/ui)도 검사하도록 exclude만 비어 있다', () => {
    const generated = JSON.parse(findGeneratedFile('design-rules.json'))

    expect(APP_DESIGN_RULES).toEqual({ ...generated, exclude: [] })
  })
})
