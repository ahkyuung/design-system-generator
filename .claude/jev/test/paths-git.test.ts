import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, it } from 'node:test'

import { getCurrentBranch } from '../src/lib/git.ts'
import { getLastJudgementPath, getLedgerPath, getLogsDir, getProgressPath, getRepoRoot, getStateDir } from '../src/lib/paths.ts'
import { makeTempRoot } from './helpers.ts'

describe('paths', () => {
  it('getRepoRoot: CLAUDE_PROJECT_DIR가 있으면 그것, 없거나 비면 cwd', () => {
    assert.equal(getRepoRoot({ CLAUDE_PROJECT_DIR: '/proj' }, '/cwd'), resolve('/proj'))
    assert.equal(getRepoRoot({}, '/cwd'), resolve('/cwd'))
    assert.equal(getRepoRoot({ CLAUDE_PROJECT_DIR: '' }, '/cwd'), resolve('/cwd'))
  })

  it('하네스 경로는 모두 루트의 .harness 아래다', () => {
    assert.equal(getLogsDir('/r'), join('/r', '.harness', 'logs'))
    assert.equal(getStateDir('/r'), join('/r', '.harness', 'state'))
    assert.equal(getLastJudgementPath('/r'), join('/r', '.harness', 'state', 'last-judgement.json'))
    assert.equal(getProgressPath('/r'), join('/r', '.harness', 'progress.json'))
    assert.equal(getLedgerPath('/r'), join('/r', '.harness', 'ledger.json'))
  })
})

describe('git: getCurrentBranch', () => {
  const git = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, stdio: 'pipe' })

  it('첫 커밋 전(unborn)에도 브랜치 이름을 돌려준다', () => {
    const root = makeTempRoot()
    git(root, 'init', '-q', '-b', 'feat/x')
    assert.equal(getCurrentBranch(root), 'feat/x')
  })

  it('detached HEAD면 짧은 커밋 해시, git 저장소가 아니면 undefined', () => {
    const root = makeTempRoot()
    git(root, 'init', '-q', '-b', 'main')
    writeFileSync(join(root, 'a.txt'), 'a\n')
    git(root, 'add', 'a.txt')
    git(root, '-c', 'user.email=t@example.com', '-c', 'user.name=t', 'commit', '-q', '-m', 'init')
    git(root, 'checkout', '-q', '--detach')
    assert.match(getCurrentBranch(root) ?? '', /^[0-9a-f]{7,}$/)
    assert.equal(getCurrentBranch(makeTempRoot()), undefined)
  })
})
