import { spawnSync } from 'node:child_process'

const GIT_TIMEOUT_MS = 2000

const runGit = (cwd: string, args: string[]): string | undefined => {
  try {
    const result = spawnSync('git', args, { cwd, encoding: 'utf8', timeout: GIT_TIMEOUT_MS, stdio: ['ignore', 'pipe', 'ignore'] })
    const output = result.status === 0 ? result.stdout.trim() : ''
    return output || undefined
  } catch {
    return undefined
  }
}

/** 첫 커밋 전(unborn)에도 동작하도록 symbolic-ref 먼저 사용 */
export const getCurrentBranch = (cwd: string): string | undefined =>
  runGit(cwd, ['symbolic-ref', '--short', '-q', 'HEAD']) ?? runGit(cwd, ['rev-parse', '--short', 'HEAD'])
