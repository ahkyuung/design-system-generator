import { toFileContent } from './outputs.util'

// TODO(T6): checker 원본으로 교체. 그때까지는 종료 코드 2로 끝남(0이면 거짓 통과)
const PLACEHOLDER_LINES = [
  '// @ts-check',
  '// 디자인 규칙 검사 스크립트 자리표시. 이 버전의 생성기에는 검사 스크립트가 아직 들어 있지 않다.',
  "import process from 'node:process'",
  '',
  "console.error('check-design-rules: 이 생성기 버전에는 검사 스크립트가 아직 포함되지 않았습니다. 검사를 하지 않았습니다.')",
  'process.exitCode = 2',
]

export const checkDesignRulesMjs = (): string => toFileContent(PLACEHOLDER_LINES)
