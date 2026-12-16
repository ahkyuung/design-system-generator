import { basename } from 'node:path'

import type { THookFailure, THookInput } from './lib/io.ts'
import { getString, isRecord, runHook } from './lib/io.ts'
import { appendLog } from './lib/log.ts'

export type TFetch = typeof fetch

export const MANAGERS = ['yarn', 'npx', 'shadcn', 'npm', 'pnpm', 'bun', 'unknown'] as const
export type TManager = (typeof MANAGERS)[number]

export const DENIED_MANAGERS: readonly TManager[] = ['npm', 'pnpm', 'bun']

export const SEVERITIES = ['critical', 'high', 'moderate', 'low', 'info'] as const
export type TSeverity = (typeof SEVERITIES)[number]

export const AUDIT_TIMEOUT_MS = 5000
/** yarn 설정의 npmMinimalAgeGate(10080분)와 같은 기준 */
export const MIN_AGE_DAYS = 7
export const DENY_REASON = 'Yarn만 사용 (dependencies.md)'
export const AUDIT_FAILED = '취약점 검사 실패 — 통과 아님'
export const UNPARSED_REASON = '명령 형태를 끝까지 해석하지 못함 — 설치일 수 있어 승인 필요'
/** 훅 timeout(15초)보다 먼저 끝내야 Claude Code가 훅을 죽이고 통과시키는 일이 없음 */
export const GATE_DEADLINE_MS = 12_000

const REGISTRY = 'https://registry.npmjs.org'
const DAY_MS = 24 * 60 * 60 * 1000

export interface IPackageSpec {
  raw: string
  name?: string
  version?: string
}

export interface IInstallCommand {
  manager: TManager
  action: string
  segment: string
  packages: IPackageSpec[]
  components: string[]
}

const NPM_INSTALL_SUBCOMMANDS = [
  'i',
  'in',
  'ins',
  'inst',
  'insta',
  'instal',
  'install',
  'isntall',
  'add',
  'ci',
  'update',
  'up',
  'upgrade',
  'exec',
  'x',
]
const PNPM_INSTALL_SUBCOMMANDS = ['add', 'i', 'install', 'dlx', 'up', 'update', 'upgrade']
const BUN_INSTALL_SUBCOMMANDS = ['add', 'a', 'i', 'install', 'x', 'update']
const WRAPPERS = ['sudo', 'env', 'time', 'command', 'exec', 'nohup', 'nice', 'timeout', 'xargs']
const WRAPPER_VALUE_OPTIONS = ['-u', '-g', '-n', '-C', '-s', '-k', '-I']
const SHELL_KEYWORDS = ['!', 'if', 'then', 'else', 'elif', 'do', 'while', 'until']
const SHELLS = ['bash', 'sh', 'zsh', 'dash', 'ksh']
const SHELL_COMMAND_OPTION = /^-[A-Za-z]*c[A-Za-z]*$/
const MANAGER_VALUE_OPTIONS = [
  '--cwd',
  '--prefix',
  '-C',
  '--dir',
  '--registry',
  '--cache',
  '--userconfig',
  '--workspace',
  '-w',
  '--filter',
  '-F',
  '--loglevel',
]
const YARN_INSTALL_ACTIONS = ['add', 'up', 'dlx', 'shadcn', 'shadcn-ui']
const YARN_RELEASE = /(?:^|\/)yarn[\w.-]*\.c?js$/
const MAX_NESTING = 4
const PACKAGE_FLAGS = ['-p', '--package']
const NON_REGISTRY_PREFIX = /^(?:\.|\/|~|file:|link:|portal:|patch:|workspace:|git\+|git:|github:|gitlab:|bitbucket:|https?:)/
const PACKAGE_NAME = /^(?:@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/
const EXACT_VERSION = /^v?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/

export const splitSegments = (command: string): string[] =>
  command
    .split(/&&|\|\||[;|\n]/)
    .map(segment =>
      segment
        .trim()
        .replace(/^[({\s]+/, '')
        .replace(/[)}\s]+$/, '')
    )
    .filter(Boolean)

export const tokenize = (segment: string): string[] => {
  const tokens: string[] = []
  for (const match of segment.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)) tokens.push(match[1] ?? match[2] ?? match[3] ?? '')
  return tokens
}

interface ISubstitutions {
  outer: string
  inner: string[]
  isBalanced: boolean
}

export const extractSubstitutions = (command: string): ISubstitutions => {
  const inner: string[] = []
  let outer = ''
  let index = 0
  let isSingleQuoted = false
  let isDoubleQuoted = false
  while (index < command.length) {
    const char = command[index] ?? ''
    const isEscape = char === '\\' && !isSingleQuoted
    if (isEscape || isSingleQuoted || char === "'" || char === '"') {
      if (char === "'" && !isDoubleQuoted) isSingleQuoted = !isSingleQuoted
      if (char === '"' && !isSingleQuoted) isDoubleQuoted = !isDoubleQuoted
      const length = isEscape ? 2 : 1
      outer += command.slice(index, index + length)
      index += length
      continue
    }
    if (command.startsWith('$(', index)) {
      let depth = 1
      let end = index + 2
      for (; end < command.length && depth > 0; end += 1) {
        if (command[end] === '(') depth += 1
        else if (command[end] === ')') depth -= 1
      }
      if (depth > 0) return { outer, inner, isBalanced: false }
      inner.push(command.slice(index + 2, end - 1))
      outer += ' '
      index = end
      continue
    }
    if (char === '`') {
      const end = command.indexOf('`', index + 1)
      if (end === -1) return { outer, inner, isBalanced: false }
      inner.push(command.slice(index + 1, end))
      outer += ' '
      index = end + 1
      continue
    }
    outer += char
    index += 1
  }
  return { outer, inner, isBalanced: !isSingleQuoted }
}

export const parsePackageSpec = (raw: string): IPackageSpec => {
  let value = raw
  const aliasIndex = value.indexOf('@npm:', 1)
  if (aliasIndex > 0) value = value.slice(aliasIndex + '@npm:'.length)
  if (value.startsWith('npm:')) value = value.slice('npm:'.length)
  if (NON_REGISTRY_PREFIX.test(value) || value.includes('://')) return { raw }
  const at = value.indexOf('@', value.startsWith('@') ? 1 : 0)
  const name = at > 0 ? value.slice(0, at) : value
  const version = at > 0 ? value.slice(at + 1) : ''
  if (!PACKAGE_NAME.test(name) || NON_REGISTRY_PREFIX.test(version)) return { raw }
  return version ? { raw, name, version } : { raw, name }
}

const positionals = (args: readonly string[]): string[] => args.filter(arg => !arg.startsWith('-'))

const parseRunner = (args: readonly string[]): { packages: string[]; rest: string[] } => {
  const packages: string[] = []
  let index = 0
  let command: string | undefined
  while (index < args.length) {
    const arg = args[index] ?? ''
    if (PACKAGE_FLAGS.includes(arg)) {
      const next = args[index + 1]
      if (next) packages.push(next)
      index += 2
      continue
    }
    if (arg.startsWith('--package=')) {
      packages.push(arg.slice('--package='.length))
      index += 1
      continue
    }
    if (arg === '--') {
      index += 1
      continue
    }
    if (arg.startsWith('-')) {
      index += 1
      continue
    }
    command = arg
    index += 1
    break
  }
  if (packages.length === 0 && command) packages.push(command)
  const rest = args.slice(index)
  if (packages.length > 0 && command && !packages.includes(command)) rest.unshift(command)
  return { packages, rest }
}

const shadcnComponents = (args: readonly string[]): string[] | null => {
  const addIndex = args.indexOf('add')
  return addIndex >= 0 ? positionals(args.slice(addIndex + 1)) : null
}

const runnerCommand = (manager: TManager, action: string, segment: string, args: readonly string[]): IInstallCommand => {
  const { packages, rest } = parseRunner(args)
  const specs = packages.map(parsePackageSpec)
  const isShadcn = specs.some(spec => spec.name === 'shadcn' || spec.name === 'shadcn-ui')
  return { manager, action, segment, packages: specs, components: isShadcn ? (shadcnComponents(rest) ?? []) : [] }
}

const unparsed = (segment: string): IInstallCommand => ({ manager: 'unknown', action: 'unparsed', segment, packages: [], components: [] })

const skipOptions = (args: readonly string[], valueOptions: readonly string[]): string[] => {
  let index = 0
  while (index < args.length && (args[index] ?? '').startsWith('-')) index += valueOptions.includes(args[index] ?? '') ? 2 : 1
  return args.slice(index)
}

const stripPrefixes = (tokens: readonly string[]): string[] => {
  let rest = [...tokens]
  for (;;) {
    const first = rest[0] ?? ''
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(first) || SHELL_KEYWORDS.includes(first)) {
      rest = rest.slice(1)
      continue
    }
    if (WRAPPERS.includes(first)) {
      rest = skipOptions(rest.slice(1), WRAPPER_VALUE_OPTIONS)
      if (first === 'timeout' && /^\d/.test(rest[0] ?? '')) rest = rest.slice(1)
      continue
    }
    return rest
  }
}

const parseYarn = (segment: string, args: readonly string[]): IInstallCommand | null => {
  const rest = skipOptions(args, MANAGER_VALUE_OPTIONS)
  const actionIndex = rest.findIndex(arg => YARN_INSTALL_ACTIONS.includes(arg))
  if (actionIndex === -1) return null
  const action = rest[actionIndex] ?? ''
  const subArgs = rest.slice(actionIndex + 1)
  if (action === 'dlx') return runnerCommand('yarn', 'dlx', segment, subArgs)
  if (action === 'shadcn' || action === 'shadcn-ui') {
    const components = shadcnComponents(subArgs)
    return components ? { manager: 'shadcn', action: 'add', segment, packages: [], components } : null
  }
  return { manager: 'yarn', action, segment, packages: positionals(subArgs).map(parsePackageSpec), components: [] }
}

const parseDenied = (manager: TManager, subcommands: readonly string[], segment: string, args: readonly string[]): IInstallCommand | null => {
  const sub = skipOptions(args, MANAGER_VALUE_OPTIONS)[0]
  return sub && subcommands.includes(sub) ? { manager, action: sub, segment, packages: [], components: [] } : null
}

const parseTokens = (segment: string, rawTokens: readonly string[], depth: number): IInstallCommand[] => {
  const tokens = stripPrefixes(rawTokens)
  const [first, ...args] = tokens
  if (!first) return []
  const bin = basename(first).replace(/@.*$/, '')

  if (SHELLS.includes(bin)) {
    const optionIndex = args.findIndex(arg => SHELL_COMMAND_OPTION.test(arg))
    if (optionIndex === -1) return []
    const script = args[optionIndex + 1]
    return script === undefined ? [unparsed(segment)] : expandCommand(script, depth + 1)
  }
  if (bin === 'eval') return expandCommand(args.join(' '), depth + 1)
  if (bin === 'corepack') return parseTokens(segment, args, depth)
  if (bin === 'node' && YARN_RELEASE.test(args[0] ?? '')) return [parseYarn(segment, args.slice(1))].filter(isCommand)

  switch (bin) {
    case 'yarn':
    case 'yarnpkg':
      return [parseYarn(segment, args)].filter(isCommand)
    case 'npx':
      return [runnerCommand('npx', 'npx', segment, args)]
    case 'shadcn':
    case 'shadcn-ui': {
      const components = shadcnComponents(args)
      return components ? [{ manager: 'shadcn', action: 'add', segment, packages: [], components }] : []
    }
    case 'npm':
      return [parseDenied('npm', NPM_INSTALL_SUBCOMMANDS, segment, args)].filter(isCommand)
    case 'pnpm':
      return [parseDenied('pnpm', PNPM_INSTALL_SUBCOMMANDS, segment, args)].filter(isCommand)
    case 'pnpx':
      return [{ manager: 'pnpm', action: 'pnpx', segment, packages: [], components: [] }]
    case 'bun':
      return [parseDenied('bun', BUN_INSTALL_SUBCOMMANDS, segment, args)].filter(isCommand)
    case 'bunx':
      return [{ manager: 'bun', action: 'bunx', segment, packages: [], components: [] }]
    default:
      return []
  }
}

const isCommand = (item: IInstallCommand | null): item is IInstallCommand => item !== null

export const parseSegment = (segment: string, depth = 0): IInstallCommand[] => parseTokens(segment, tokenize(segment), depth)

const expandCommand = (command: string, depth: number): IInstallCommand[] => {
  if (depth > MAX_NESTING) return [unparsed(command)]
  const { outer, inner, isBalanced } = extractSubstitutions(command)
  const found = [...inner.flatMap(item => expandCommand(item, depth + 1)), ...splitSegments(outer).flatMap(segment => parseSegment(segment, depth))]
  return isBalanced ? found : [...found, unparsed(command)]
}

export const parseInstallCommands = (command: string): IInstallCommand[] => expandCommand(command, 0)

export type TSeverityCounts = Record<TSeverity, number>

export interface IPackageAudit {
  spec: IPackageSpec
  version?: string
  resolvedFrom?: 'exact' | 'tag' | 'latest'
  ageDays?: number
  vulnerabilities?: TSeverityCounts
  error?: string
}

export interface IAuditOptions {
  fetchImpl?: TFetch
  timeoutMs?: number
  now?: number
}

const emptyCounts = (): TSeverityCounts => ({ critical: 0, high: 0, moderate: 0, low: 0, info: 0 })

const isSeverity = (value: unknown): value is TSeverity => typeof value === 'string' && (SEVERITIES as readonly string[]).includes(value)

const errorMessage = (error: unknown): string => (error instanceof Error ? error.message : String(error))

const resolveVersion = (spec: IPackageSpec, packument: Record<string, unknown>): Pick<IPackageAudit, 'version' | 'resolvedFrom'> => {
  const distTags = isRecord(packument['dist-tags']) ? packument['dist-tags'] : {}
  const versions = isRecord(packument.versions) ? packument.versions : {}
  const requested = spec.version?.replace(/^v/, '')
  if (requested && EXACT_VERSION.test(requested) && requested in versions) return { version: requested, resolvedFrom: 'exact' }
  if (requested && typeof distTags[requested] === 'string') return { version: distTags[requested], resolvedFrom: 'tag' }
  const latest = distTags.latest
  return typeof latest === 'string' ? { version: latest, resolvedFrom: 'latest' } : {}
}

const fetchPackument = async (fetchImpl: TFetch, name: string, signal: AbortSignal): Promise<Record<string, unknown>> => {
  const response = await fetchImpl(`${REGISTRY}/${name.replace('/', '%2F')}`, { headers: { accept: 'application/json' }, signal })
  if (!response.ok) throw new Error(`registry ${response.status}`)
  const body: unknown = await response.json()
  if (!isRecord(body)) throw new Error('registry 응답 형식 오류')
  return body
}

export const auditPackages = async (specs: readonly IPackageSpec[], options: IAuditOptions = {}): Promise<IPackageAudit[]> => {
  const fetchImpl = options.fetchImpl ?? fetch
  const now = options.now ?? Date.now()
  const signal = AbortSignal.timeout(options.timeoutMs ?? AUDIT_TIMEOUT_MS)

  const audits = await Promise.all(
    specs.map(async (spec): Promise<IPackageAudit> => {
      if (!spec.name) return { spec, error: '레지스트리 밖 출처 — 검사 불가' }
      try {
        const packument = await fetchPackument(fetchImpl, spec.name, signal)
        const resolved = resolveVersion(spec, packument)
        if (!resolved.version) return { spec, error: '버전 확인 실패' }
        const publishedAt = isRecord(packument.time) ? packument.time[resolved.version] : undefined
        const ageDays = typeof publishedAt === 'string' ? Math.floor((now - Date.parse(publishedAt)) / DAY_MS) : undefined
        return { spec, ...resolved, ageDays }
      } catch (error) {
        return { spec, error: `레지스트리 조회 실패 (${errorMessage(error)})` }
      }
    })
  )

  const resolved = audits.filter(audit => audit.spec.name && audit.version && !audit.error)
  if (resolved.length === 0) return audits

  const body: Record<string, string[]> = {}
  for (const audit of resolved) {
    const name = audit.spec.name ?? ''
    body[name] = [...(body[name] ?? []), audit.version ?? '']
  }
  try {
    const response = await fetchImpl(`${REGISTRY}/-/npm/v1/security/advisories/bulk`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(body),
      signal,
    })
    if (!response.ok) throw new Error(`advisories ${response.status}`)
    const advisories: unknown = await response.json()
    if (!isRecord(advisories)) throw new Error('advisories 응답 형식 오류')
    for (const audit of resolved) {
      const counts = emptyCounts()
      const list = advisories[audit.spec.name ?? '']
      if (Array.isArray(list)) {
        for (const advisory of list) {
          if (isRecord(advisory) && isSeverity(advisory.severity)) counts[advisory.severity] += 1
        }
      }
      audit.vulnerabilities = counts
    }
  } catch (error) {
    for (const audit of resolved) audit.error = `${AUDIT_FAILED} (${errorMessage(error)})`
  }
  return audits
}

export type TGateDecision = 'deny' | 'ask'

export interface IGateResult {
  decision: TGateDecision
  reason: string
  commands: IInstallCommand[]
  audits: IPackageAudit[]
}

const formatAudit = (audit: IPackageAudit): string => {
  const label = audit.spec.name ? `${audit.spec.name}@${audit.version ?? audit.spec.version ?? '?'}` : audit.spec.raw
  const parts: string[] = []
  if (audit.resolvedFrom === 'latest' && audit.spec.version) parts.push(`'${audit.spec.version}'는 범위라 latest 기준`)
  if (audit.error) {
    parts.push(audit.error.startsWith(AUDIT_FAILED) ? audit.error : `${audit.error} — ${AUDIT_FAILED}`)
  } else if (audit.vulnerabilities) {
    const total = SEVERITIES.reduce((sum, severity) => sum + (audit.vulnerabilities?.[severity] ?? 0), 0)
    const detail = SEVERITIES.filter(severity => (audit.vulnerabilities?.[severity] ?? 0) > 0)
      .map(severity => `${severity} ${audit.vulnerabilities?.[severity]}`)
      .join(', ')
    parts.push(total === 0 ? '취약점 없음' : `취약점 ${total}건 (${detail})`)
  }
  if (audit.ageDays !== undefined)
    parts.push(audit.ageDays < MIN_AGE_DAYS ? `경고: 공개 ${audit.ageDays}일 (${MIN_AGE_DAYS}일 미만)` : `공개 ${audit.ageDays}일`)
  return `- ${label}: ${parts.join(' · ')}`
}

export const buildAskReason = (commands: readonly IInstallCommand[], audits: readonly IPackageAudit[]): string => {
  const lines = ['의존성 게이트 (dependencies.md §2) — 승인 전 확인', ...commands.map(command => `명령: ${command.segment}`)]
  lines.push(...audits.map(formatAudit))
  const components = commands.flatMap(command => command.components)
  if (components.length > 0) lines.push(`- shadcn 컴포넌트: ${components.join(', ')} (함께 설치될 패키지는 shadcn이 정한다 — 설치 후 감사로 확인)`)
  if (commands.some(command => command.manager === 'unknown')) lines.push(`- ${UNPARSED_REASON}`)
  if (audits.length === 0 && components.length === 0) lines.push(`- 검사할 패키지를 찾지 못함 — ${AUDIT_FAILED}`)
  lines.push('설치 후 `yarn npm audit --all --recursive` 결과를 보고에 붙인다. high 이상이면 멈추고 보고한다.')
  return lines.join('\n')
}

export const evaluateCommand = async (command: string, options: IAuditOptions = {}): Promise<IGateResult | null> => {
  const commands = parseInstallCommands(command)
  if (commands.length === 0) return null
  const denied = commands.filter(item => DENIED_MANAGERS.includes(item.manager))
  if (denied.length > 0) {
    const reason = `${DENY_REASON} — ${denied.map(item => `\`${item.segment}\``).join(', ')} 대신 \`yarn add\`·\`yarn dlx\`를 쓴다.`
    return { decision: 'deny', reason, commands, audits: [] }
  }
  const audits = await auditPackages(
    commands.flatMap(item => item.packages),
    options
  )
  return { decision: 'ask', reason: buildAskReason(commands, audits), commands, audits }
}

export const handleBashTool = async (
  input: THookInput | null,
  root: string,
  options: IAuditOptions = {}
): Promise<Record<string, unknown> | null> => {
  if (!input || !isRecord(input.tool_input)) return null
  const command = getString(input.tool_input.command)
  if (!command) return null
  const result = await evaluateCommand(command, options)
  if (!result) return null
  appendLog(root, 'dependency-gate', {
    sessionId: getString(input.session_id),
    decision: result.decision,
    managers: result.commands.map(item => item.manager),
    packages: result.audits.map(audit => ({
      name: audit.spec.name ?? audit.spec.raw,
      version: audit.version,
      ageDays: audit.ageDays,
      vulnerabilities: audit.vulnerabilities,
      failed: Boolean(audit.error),
    })),
  })
  return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: result.decision, permissionDecisionReason: result.reason } }
}

export const failClosedOutput = (failure: THookFailure): Record<string, unknown> => ({
  hookSpecificOutput: {
    hookEventName: 'PreToolUse',
    permissionDecision: 'ask',
    permissionDecisionReason: `의존성 게이트 ${failure === 'timeout' ? '시간 초과' : '오류'} — ${AUDIT_FAILED}. 명령을 직접 확인한 뒤 승인한다 (dependencies.md §2)`,
  },
})

if (import.meta.main) {
  await runHook('dependency-gate', (input, root) => handleBashTool(input, root), { onFailure: failClosedOutput, deadlineMs: GATE_DEADLINE_MS })
}
