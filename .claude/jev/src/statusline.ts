import { resolve } from 'node:path'

import type { TJudgeMode } from './judge/index.ts'
import { getJudgeMode } from './judge/index.ts'
import { getCurrentBranch } from './lib/git.ts'
import type { THookInput } from './lib/io.ts'
import { getString, isRecord, runHook } from './lib/io.ts'

export interface IStatusLineParts {
  branch?: string
  mode: TJudgeMode
  model?: string
  contextPercent?: number
}

export const readStatusInput = (input: THookInput | null): { model?: string; contextPercent?: number; cwd?: string; projectDir?: string } => {
  const model = isRecord(input?.model) ? (getString(input.model.display_name) ?? getString(input.model.id)) : undefined
  const window = isRecord(input?.context_window) ? input.context_window : undefined
  const used = window?.used_percentage
  const contextPercent = typeof used === 'number' && Number.isFinite(used) ? used : undefined
  const workspace = isRecord(input?.workspace) ? input.workspace : undefined
  return { model, contextPercent, cwd: getString(workspace?.current_dir) ?? getString(input?.cwd), projectDir: getString(workspace?.project_dir) }
}

export const formatStatusLine = (parts: IStatusLineParts): string =>
  [parts.branch, `jev:${parts.mode}`, parts.model, parts.contextPercent === undefined ? undefined : `ctx ${Math.round(parts.contextPercent)}%`]
    .filter(Boolean)
    .join(' · ')

export const handleStatusLine = (input: THookInput | null, root: string, env: NodeJS.ProcessEnv = process.env): string => {
  const { model, contextPercent, cwd, projectDir } = readStatusInput(input)
  const repoRoot = env.CLAUDE_PROJECT_DIR ? root : resolve(projectDir ?? root)
  return formatStatusLine({ branch: getCurrentBranch(cwd ?? repoRoot), mode: getJudgeMode(repoRoot, env), model, contextPercent })
}

if (import.meta.main) {
  await runHook('statusline', (input, root) => handleStatusLine(input, root))
}
