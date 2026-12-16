import ts from 'typescript'
import { describe, expect, it } from 'vitest'

import { STATUSES } from '../tokens.constant'
import { statusBadgeTsx } from './statusBadgeTsx'

/** 타입 검사는 하지 않음. 대상 프로젝트의 react·cva 타입이 이 저장소에 없음 */
const getSyntaxErrors = (source: string, fileName: string): string[] => {
  const { diagnostics = [] } = ts.transpileModule(source, {
    fileName,
    reportDiagnostics: true,
    compilerOptions: { jsx: ts.JsxEmit.Preserve, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  })
  return diagnostics.map(diagnostic => ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'))
}

const getImportSources = (source: string): string[] => [...source.matchAll(/^import .* from "([^"]+)"$/gm)].map(match => match[1] ?? '')

describe('statusBadgeTsx (OUT-06)', () => {
  it('TypeScript 컴파일러로 TSX 구문 오류 없이 파싱된다', () => {
    const source = statusBadgeTsx()

    const errors = getSyntaxErrors(source, 'status-badge.tsx')

    expect(errors).toEqual([])
  })

  it('shadcn 기본 구성(react, class-variance-authority, @/lib/utils) 밖의 모듈을 import하지 않는다 (P-04)', () => {
    const source = statusBadgeTsx()

    const imports = getImportSources(source)

    expect(imports).toEqual(['react', 'class-variance-authority', '@/lib/utils'])
  })

  it('상태 5종마다 bg-status-<status> text-status-<status>-foreground를 cva로 정의하고 기본은 neutral이다', () => {
    const source = statusBadgeTsx()

    expect(source).toContain('cva(')
    for (const status of STATUSES) {
      expect(source).toContain(`${status}: "bg-status-${status} text-status-${status}-foreground",`)
    }
    expect(source).toContain('status: "neutral",')
  })

  it('children을 타입으로 필수로 두고 className을 cn 마지막에 합친다', () => {
    const source = statusBadgeTsx()

    expect(source).toContain('children: Exclude<React.ReactNode, null | undefined | boolean>')
    expect(source).toContain('cn(statusBadgeVariants({ status }), className)')
  })
})
