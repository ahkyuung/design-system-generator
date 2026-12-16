import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const SCRIPT_PATH = fileURLToPath(new URL('./check-design-rules.mjs', import.meta.url))

const runChecker = (args: readonly string[]) => spawnSync(process.execPath, [SCRIPT_PATH, ...args], { encoding: 'utf8' })

describe('check-design-rules (CHK-01, CHK-06)', () => {
  it('--help를 넣으면 사용법을 출력하고 0으로 끝난다', () => {
    const result = runChecker(['--help'])

    expect(result.status).toBe(0)
    expect(result.stdout).toContain('--cwd <dir>')
  })

  it('검사를 요청하면 아직 구현되지 않았다고 알리고 2로 끝난다', () => {
    const result = runChecker([])

    expect(result.status).toBe(2)
    expect(result.stderr).toContain('아직 구현되지 않음(T6)')
  })
})
