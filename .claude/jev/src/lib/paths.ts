import { join, resolve } from 'node:path'

export const getRepoRoot = (env: NodeJS.ProcessEnv = process.env, cwd: string = process.cwd()): string => resolve(env.CLAUDE_PROJECT_DIR || cwd)

export const getHarnessDir = (root: string): string => join(root, '.harness')

export const getLogsDir = (root: string): string => join(root, '.harness', 'logs')

export const getStateDir = (root: string): string => join(root, '.harness', 'state')

export const getLastJudgementPath = (root: string): string => join(root, '.harness', 'state', 'last-judgement.json')

export const getProgressPath = (root: string): string => join(root, '.harness', 'progress.json')

export const getLedgerPath = (root: string): string => join(root, '.harness', 'ledger.json')
