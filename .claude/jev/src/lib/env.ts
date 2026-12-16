import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export const JEV_KEY_NAME = 'JEV_API_KEY'
export const SEND_PROMPT_NAME = 'JEV_SEND_PROMPT'

export type TKeySource = 'env' | 'env-file' | 'none'

export interface IKeyLookup {
  key?: string
  source: TKeySource
}

export const parseDotenv = (text: string): Record<string, string> => {
  const result: Record<string, string> = {}
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line)
    if (!match) continue
    const name = match[1] ?? ''
    let value = (match[2] ?? '').trim()
    const quote = value[0]
    const closing = quote === '"' || quote === "'" ? value.indexOf(quote, 1) : -1
    value = closing > 0 ? value.slice(1, closing) : value.replace(/\s+#.*$/, '')
    result[name] = value
  }
  return result
}

/** key는 판정 호출에만 사용. 로그에는 hasKey만 */
export const findJevKey = (root: string, env: NodeJS.ProcessEnv = process.env): IKeyLookup => {
  const fromEnv = env[JEV_KEY_NAME]?.trim()
  if (fromEnv) return { key: fromEnv, source: 'env' }
  try {
    const fromFile = parseDotenv(readFileSync(join(root, '.env.local'), 'utf8'))[JEV_KEY_NAME]?.trim()
    if (fromFile) return { key: fromFile, source: 'env-file' }
  } catch {}
  return { source: 'none' }
}

export const isPromptSendingEnabled = (env: NodeJS.ProcessEnv = process.env): boolean => env[SEND_PROMPT_NAME] === '1'
