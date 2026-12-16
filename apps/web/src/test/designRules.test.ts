import { execFile } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { describe, expect, it } from 'vitest'

const REPO_ROOT = fileURLToPath(new URL('../../../../', import.meta.url))
const CHECKER_PATH = fileURLToPath(new URL('../../../../packages/checker/src/check-design-rules.mjs', import.meta.url))

interface ICheckerViolation {
  rule: string
  severity: 'error' | 'warn'
  file: string
}

interface ICheckerReport {
  filesChecked: number
  summary: { error: number; warn: number }
  violations: ICheckerViolation[]
}

const runChecker = async (): Promise<ICheckerReport> => {
  // error가 있으면 checker가 0이 아닌 코드로 끝난다. 그때도 JSON 보고는 stdout에 있으므로 거기서 읽는다
  const { stdout } = await promisify(execFile)(process.execPath, [CHECKER_PATH, '--cwd', 'apps/web', '--json'], { cwd: REPO_ROOT }).catch(
    (error: { stdout?: string }) => ({ stdout: error.stdout ?? '' })
  )
  return JSON.parse(stdout)
}

describe('화면 자체의 규칙 준수 (WEB-07)', () => {
  it('apps/web을 checker로 검사하면 error 0, 도메인 토큰 직접 사용(DS006) 0이다', { timeout: 60_000 }, async () => {
    const report = await runChecker()

    expect(report.filesChecked).toBeGreaterThan(0)
    expect(report.violations.filter(violation => violation.severity === 'error')).toEqual([])
    expect(report.summary.error).toBe(0)
    expect(report.violations.filter(violation => violation.rule === 'DS006')).toEqual([])
  })
})
