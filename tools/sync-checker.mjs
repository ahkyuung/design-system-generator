import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HELP = `사용법: node tools/sync-checker.mjs [--check]
  (기본)   packages/checker/src/check-design-rules.mjs → packages/core/src/outputs/checkDesignRulesMjs.constant.ts 생성
  --check  메모리에서 계산해 디스크와 비교, 어긋나면 종료 1
종료 코드: 0 일치/생성 완료, 1 어긋남, 2 사용법 오류`

export const SOURCE_PATH = 'packages/checker/src/check-design-rules.mjs'
export const TARGET_PATH = 'packages/core/src/outputs/checkDesignRulesMjs.constant.ts'

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

export function toConstantModule(source) {
  return [
    `// 생성물 — 직접 수정 금지 (yarn sync:checker). 원본: ${SOURCE_PATH}`,
    '',
    '/** 대상 프로젝트의 scripts/check-design-rules.mjs 내용 (OUT-01, CHK-07). checker 원본과 바이트 단위로 같다 */',
    `export const CHECK_DESIGN_RULES_MJS = ${JSON.stringify(source)}`,
    '',
  ].join('\n')
}

export function run(argv, root = REPO_ROOT) {
  if (argv.includes('--help') || argv.includes('-h')) return { code: 0, out: HELP }
  const unknown = argv.find(arg => arg !== '--check')
  if (unknown !== undefined) return { code: 2, out: `알 수 없는 옵션: ${unknown}\n${HELP}` }
  const expected = toConstantModule(readFileSync(join(root, SOURCE_PATH), 'utf8'))
  const targetPath = join(root, TARGET_PATH)
  const actual = existsSync(targetPath) ? readFileSync(targetPath, 'utf8') : undefined
  if (argv.includes('--check')) {
    return actual === expected
      ? { code: 0, out: `sync-checker: 일치 (${TARGET_PATH})` }
      : { code: 1, out: `sync-checker: ${TARGET_PATH}가 checker 원본과 다릅니다. yarn sync:checker를 실행하세요` }
  }
  if (actual !== expected) writeFileSync(targetPath, expected)
  return { code: 0, out: `sync-checker: ${actual === expected ? '변경 없음' : '생성함'} (${TARGET_PATH})` }
}

if (import.meta.main) {
  const { code, out } = run(process.argv.slice(2))
  ;(code === 0 ? console.log : console.error)(out)
  process.exitCode = code
}
