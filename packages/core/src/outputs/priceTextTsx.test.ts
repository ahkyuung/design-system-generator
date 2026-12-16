import ts from 'typescript'
import { describe, expect, it } from 'vitest'

import { priceTextTsx } from './priceTextTsx'

/** 타입 검사는 하지 않음. 대상 프로젝트의 react 타입이 이 저장소에 없음 */
const getSyntaxErrors = (source: string, fileName: string): string[] => {
  const { diagnostics = [] } = ts.transpileModule(source, {
    fileName,
    reportDiagnostics: true,
    compilerOptions: { jsx: ts.JsxEmit.Preserve, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  })
  return diagnostics.map(diagnostic => ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'))
}

const getImportSources = (source: string): string[] => [...source.matchAll(/^import .* from "([^"]+)"$/gm)].map(match => match[1] ?? '')

describe('priceTextTsx (OUT-06)', () => {
  it('TypeScript 컴파일러로 TSX 구문 오류 없이 파싱된다', () => {
    const source = priceTextTsx()

    const errors = getSyntaxErrors(source, 'price-text.tsx')

    expect(errors).toEqual([])
  })

  it('구문 검사는 깨진 TSX를 실제로 잡아낸다', () => {
    const broken = `${priceTextTsx()}\nconst x = <span>\n`

    const errors = getSyntaxErrors(broken, 'price-text.tsx')

    expect(errors.length).toBeGreaterThan(0)
  })

  it('shadcn 기본 구성(react, @/lib/utils) 밖의 모듈을 import하지 않는다 (P-04)', () => {
    const source = priceTextTsx()

    const imports = getImportSources(source)

    expect(imports).toEqual(['react', '@/lib/utils'])
  })

  it('양수·음수·0에 text-price-up·text-price-down·text-price-flat을 쓰고 숫자는 tabular-nums다', () => {
    const source = priceTextTsx()

    expect(source).toContain('up: "text-price-up",')
    expect(source).toContain('down: "text-price-down",')
    expect(source).toContain('flat: "text-price-flat",')
    expect(source).toContain('"tabular-nums"')
  })

  it('부호를 글자로 쓰고 상승·하락·변동 없음을 sr-only로 붙이며 showSign 기본은 true다', () => {
    const source = priceTextTsx()

    expect(source).toContain('up: "+",')
    expect(source).toContain('down: "−",')
    expect(source).toContain('up: "상승",')
    expect(source).toContain('down: "하락",')
    expect(source).toContain('flat: "변동 없음",')
    expect(source).toContain('className="sr-only"')
    expect(source).toContain('showSign = true')
  })
})
