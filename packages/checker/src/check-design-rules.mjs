// @ts-check
// 디자인 시스템 생성기의 규칙 설정 기준 JSX/TSX 검사, 사용법은 --help
// Node 20 이상, 내장 모듈만 사용, 파일 읽기 전용
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const HELP = `사용법: node scripts/check-design-rules.mjs [--cwd <dir>] [--config <path>] [--json]
  --cwd <dir>      검사할 프로젝트 루트 (기본: 현재 폴더)
  --config <path>  설정 파일 (기본: <cwd>/design-rules.json)
  --json           사람용 출력 대신 JSON 출력
  --help           이 도움말
종료 코드: 0 error 없음, 1 error 1개 이상, 2 설정 파일 형식 오류·잘못된 옵션`

/** CHK-06 */
const EXIT_OK = 0
const EXIT_HAS_ERROR = 1
const EXIT_USAGE_ERROR = 2

/** CHK-01 */
const CONFIG_FILE_NAME = 'design-rules.json'

/** OUT-05 */
const CONFIG_VERSION = 1

/** CHK-05 */
const OUTPUT_VERSION = 1

/** @typedef {'DS001' | 'DS002' | 'DS003' | 'DS004' | 'DS005' | 'DS006' | 'DS007'} TRuleId */
/** @typedef {'error' | 'warn' | 'off'} TRuleLevel */
/** @typedef {'error' | 'warn'} TSeverity */

/**
 * @typedef {object} IConfig
 * @property {string[]} include
 * @property {string[]} exclude
 * @property {string[]} tokens
 * @property {Record<TRuleId, TRuleLevel>} rules
 */

/**
 * @typedef {object} IViolation
 * @property {TRuleId} rule
 * @property {TSeverity} severity
 * @property {string} file
 * @property {number} line
 * @property {number} column
 * @property {string} value
 * @property {string} message
 */

/** @typedef {object} IFinding @property {TRuleId} rule @property {number} offset @property {string} value @property {string} message */

/** @typedef {object} IClassToken @property {string} value @property {number} offset */

/**
 * @typedef {object} IStringPiece
 * @property {string} text
 * @property {number} offset
 * @property {boolean} isJoinedBefore
 * @property {boolean} isJoinedAfter
 */

/** @typedef {object} IStyleEntry @property {string} key @property {number} offset @property {string} valueText */

/**
 * @typedef {object} ICliOptions
 * @property {string | undefined} cwd
 * @property {string | undefined} config
 * @property {boolean} isJson
 * @property {boolean} isHelp
 */

/** CHK-03. 순서가 중복 보고 우선순위(번호 작은 규칙만 남김) */
export const RULE_IDS = /** @type {const} */ (['DS001', 'DS002', 'DS003', 'DS004', 'DS005', 'DS006', 'DS007'])

/** CHK-03 */
const DEFAULT_RULE_LEVELS = /** @type {const} */ ({
  DS001: 'error',
  DS002: 'error',
  DS003: 'error',
  DS004: 'warn',
  DS005: 'error',
  DS006: 'warn',
  DS007: 'error',
})

const RULE_LEVELS = ['error', 'warn', 'off']

/** OUT-05 */
const DEFAULT_INCLUDE = ['src/**/*.{tsx,jsx}']
const DEFAULT_EXCLUDE = ['src/components/ui/**']

/** OUT-05. 오타가 조용히 무시되지 않게 모르는 키는 형식 오류 */
const CONFIG_KEYS = ['$schema', 'version', 'include', 'exclude', 'tokens', 'rules']

/** CHK-07. `.git`은 JSX 없이 크기만 커서 함께 제외 */
const ALWAYS_EXCLUDED_DIRECTORIES = new Set(['node_modules', '.next', 'dist', 'build', '.git'])

/** CHK-03. 긴 접두사 우선 일치 필요(`ring-offset-`가 `ring-`보다 먼저) */
const COLOR_UTILITY_PREFIXES = [
  'ring-offset-',
  'border-x-',
  'border-y-',
  'border-t-',
  'border-r-',
  'border-b-',
  'border-l-',
  'border-s-',
  'border-e-',
  'decoration-',
  'placeholder-',
  'outline-',
  'divide-',
  'border-',
  'shadow-',
  'accent-',
  'stroke-',
  'caret-',
  'ring-',
  'fill-',
  'from-',
  'text-',
  'via-',
  'bg-',
  'to-',
]

const NON_COLOR_VALUE_PATTERNS = /** @type {Record<string, RegExp>} */ ({
  'bg-':
    /^(fixed|local|scroll|auto|cover|contain|none|center|top|bottom|left|right|(left|right)-(top|bottom)|(top|bottom)-(left|right)|no-repeat|repeat(-.+)?|clip-.+|origin-.+|gradient-.+|linear-.+|radial(-.+)?|conic(-.+)?|blend-.+|size-.+|position-.+|opacity-.+)$/,
  'text-': /^(xs|sm|base|lg|[2-9]?xl|left|center|right|justify|start|end|wrap|nowrap|balance|pretty|ellipsis|clip|opacity-.+|shadow(-.+)?)$/,
  'border-': /^(x|y|t|r|b|l|s|e|solid|dashed|dotted|double|hidden|none|collapse|separate|spacing(-.+)?|opacity-.+)$/,
  'ring-': /^(inset|opacity-.+)$/,
  'outline-': /^(none|hidden|solid|dashed|dotted|double|offset-.+)$/,
  'divide-': /^(x|y|(x|y)-.+|solid|dashed|dotted|double|none|opacity-.+)$/,
  'fill-': /^none$/,
  'stroke-': /^none$/,
  'shadow-': /^(2xs|xs|sm|md|lg|xl|2xl|inner|none)$/,
  'accent-': /^auto$/,
  'caret-': /^auto$/,
  'decoration-': /^(auto|from-font|solid|double|dotted|dashed|wavy|clone|slice)$/,
  'placeholder-': /^opacity-.+$/,
})

const NUMERIC_VALUE_PATTERN = /^(\d+(\.\d+)?%?|px)$/

/** CHK-03 */
const ALLOWED_COLOR_VALUES = new Set(['transparent', 'current', 'inherit', 'white', 'black'])

/** DS001 */
const DEFAULT_PALETTE_PATTERN =
  /^(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(50|100|200|300|400|500|600|700|800|900|950)$/

/** DS006 */
const PRICE_TOKEN_PATTERN = /^price-(up|down|flat)$/
const STATUS_TOKEN_PATTERN = /^status-(success|warning|danger|info|neutral)(-foreground)?$/

/** DS006 */
const DOMAIN_COMPONENT_DIRECTORY = 'src/components/domain/'

/** DS002 */
const COLOR_LITERAL_PATTERN =
  /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![0-9a-z])|(?<![\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\(/i

/** DS002 */
const CSS_NAMED_COLORS = new Set(
  (
    'aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse ' +
    'chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta ' +
    'darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet ' +
    'deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green ' +
    'greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan ' +
    'lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey ' +
    'lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen ' +
    'mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive ' +
    'olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple ' +
    'rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey ' +
    'snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen'
  ).split(' ')
)

/** DS007 */
const OUTLINE_REMOVAL_UTILITIES = new Set(['outline-none', 'outline-hidden'])

/** DS007 */
const FOCUS_VISIBLE_VARIANT = 'focus-visible'
const FOCUS_INDICATOR_PATTERN = /^(ring|outline)(-|$)/

/** DS005 */
const STYLE_COLOR_PROPERTY_PATTERN = /^(color|background|fill|stroke|.*Color)$/

/** DS005 */
const MAX_STYLE_VALUE_LENGTH = 60

/** CHK-03 */
const RULE_MESSAGES = /** @type {const} */ ({
  DS002: '임의 색 값 대신 토큰 유틸리티를 쓰세요 (예: bg-primary)',
  DS003: 'design-rules.json의 tokens에 없는 색 이름입니다. 생성된 토큰을 쓰세요',
  DS004: '임의 값 대신 스케일 값을 쓰세요',
  DS005: "인라인 style에 색을 넣지 말고 토큰 유틸리티를 쓰세요. CSS 변수 주입({'--primary': ...})은 허용합니다",
  DS007: '포커스 표시를 없앴습니다. focus-visible:ring-2 focus-visible:ring-ring 같은 대체 표시를 함께 쓰세요',
})

/** @param {string} colorPrefix */
const formatDefaultPaletteMessage = colorPrefix => `Tailwind 기본 팔레트 색 대신 토큰을 쓰세요 (예: ${colorPrefix}primary)`

/** @param {string} token */
const formatDomainTokenMessage = token =>
  `도메인 토큰(${token})을 직접 쓰지 말고 ${PRICE_TOKEN_PATTERN.test(token) ? '<PriceText>' : '<StatusBadge>'}를 쓰세요`

// ─── 인자 파싱 (CHK-01) ───────────────────────────────────────────

/** @param {readonly string[]} argv @returns {{ isValid: true, options: ICliOptions } | { isValid: false, message: string }} */
export const parseArgs = argv => {
  /** @type {ICliOptions} */
  const options = { cwd: undefined, config: undefined, isJson: false, isHelp: false }
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index] ?? ''
    if (arg === '--help' || arg === '-h') {
      options.isHelp = true
      continue
    }
    if (arg === '--json') {
      options.isJson = true
      continue
    }
    const [name, inlineValue] =
      arg.startsWith('--') && arg.includes('=') ? [arg.slice(0, arg.indexOf('=')), arg.slice(arg.indexOf('=') + 1)] : [arg, undefined]
    if (name !== '--cwd' && name !== '--config') {
      return { isValid: false, message: `알 수 없는 옵션: ${arg}` }
    }
    const value = inlineValue ?? argv[index + 1]
    if (value === undefined || value === '' || (inlineValue === undefined && value.startsWith('--'))) {
      return { isValid: false, message: `${name}에 값이 없습니다` }
    }
    if (inlineValue === undefined) {
      index += 1
    }
    if (name === '--cwd') {
      options.cwd = value
    } else {
      options.config = value
    }
  }
  return { isValid: true, options }
}

// ─── 설정 읽기 (OUT-05) ──────────────────────────────────────────

/** @param {unknown} value */
const isStringArray = value => Array.isArray(value) && value.every(item => typeof item === 'string')

/** @param {unknown} value @returns {value is Record<string, unknown>} */
const isPlainObject = value => typeof value === 'object' && value !== null && !Array.isArray(value)

export const createDefaultConfig = () =>
  /** @type {IConfig} */ ({
    include: [...DEFAULT_INCLUDE],
    exclude: [...DEFAULT_EXCLUDE],
    tokens: [],
    rules: { ...DEFAULT_RULE_LEVELS },
  })

/** @param {string} text @returns {{ isValid: true, config: IConfig } | { isValid: false, message: string }} */
export const parseConfig = text => {
  /** @type {unknown} */
  let raw
  try {
    raw = JSON.parse(text)
  } catch (error) {
    return { isValid: false, message: `JSON이 아닙니다 (${error instanceof Error ? error.message : String(error)})` }
  }
  if (!isPlainObject(raw)) {
    return { isValid: false, message: '최상위가 객체여야 합니다' }
  }
  const unknownKey = Object.keys(raw).find(key => !CONFIG_KEYS.includes(key))
  if (unknownKey !== undefined) {
    return { isValid: false, message: `모르는 키: ${unknownKey}` }
  }
  if (raw.version !== undefined && raw.version !== CONFIG_VERSION) {
    return { isValid: false, message: `version은 ${CONFIG_VERSION}이어야 합니다` }
  }
  for (const key of ['include', 'exclude', 'tokens']) {
    if (raw[key] !== undefined && !isStringArray(raw[key])) {
      return { isValid: false, message: `${key}는 문자열 배열이어야 합니다` }
    }
  }
  const config = createDefaultConfig()
  if (raw.rules !== undefined) {
    const rules = raw.rules
    if (!isPlainObject(rules)) {
      return { isValid: false, message: 'rules는 객체여야 합니다' }
    }
    for (const [ruleId, level] of Object.entries(rules)) {
      if (!RULE_IDS.includes(/** @type {TRuleId} */ (ruleId))) {
        return { isValid: false, message: `모르는 규칙: ${ruleId}` }
      }
      if (typeof level !== 'string' || !RULE_LEVELS.includes(level)) {
        return { isValid: false, message: `${ruleId}의 등급은 error, warn, off 중 하나여야 합니다` }
      }
      config.rules[/** @type {TRuleId} */ (ruleId)] = /** @type {TRuleLevel} */ (level)
    }
  }
  return {
    isValid: true,
    config: {
      ...config,
      include: isStringArray(raw.include) ? [...raw.include] : config.include,
      exclude: isStringArray(raw.exclude) ? [...raw.exclude] : config.exclude,
      tokens: isStringArray(raw.tokens) ? [...raw.tokens] : config.tokens,
    },
  }
}

/**
 * @param {string} configPath
 * @param {boolean} isExplicit
 * @returns {{ isValid: true, config: IConfig, warning: string | undefined } | { isValid: false, message: string }}
 */
const readConfigFile = (configPath, isExplicit) => {
  if (!fs.existsSync(configPath)) {
    if (isExplicit) {
      return { isValid: false, message: `설정 파일이 없습니다: ${configPath}` }
    }
    return {
      isValid: true,
      config: createDefaultConfig(),
      warning: `경고: ${CONFIG_FILE_NAME}이 없어 기본 설정으로 검사합니다 (tokens가 비어 있어 DS003은 꺼짐)`,
    }
  }
  const result = parseConfig(fs.readFileSync(configPath, 'utf8'))
  if (!result.isValid) {
    return { isValid: false, message: `설정 파일 형식 오류: ${configPath}: ${result.message}` }
  }
  return { ...result, warning: undefined }
}

// ─── 파일 찾기 (CHK-07) ──────────────────────────────────────────

/** @param {string} pattern @returns {string[]} */
const expandBraces = pattern => {
  const open = pattern.indexOf('{')
  if (open === -1) {
    return [pattern]
  }
  let depth = 0
  for (let index = open; index < pattern.length; index += 1) {
    const char = pattern[index]
    if (char === '{') {
      depth += 1
    } else if (char === '}') {
      depth -= 1
      if (depth === 0) {
        const body = pattern.slice(open + 1, index)
        const head = pattern.slice(0, open)
        const tail = pattern.slice(index + 1)
        return splitTopLevelCommas(body).flatMap(option => expandBraces(`${head}${option}${tail}`))
      }
    }
  }
  return [pattern]
}

/** @param {string} body @returns {string[]} */
const splitTopLevelCommas = body => {
  const parts = []
  let depth = 0
  let start = 0
  for (let index = 0; index < body.length; index += 1) {
    const char = body[index]
    if (char === '{') depth += 1
    else if (char === '}') depth -= 1
    else if (char === ',' && depth === 0) {
      parts.push(body.slice(start, index))
      start = index + 1
    }
  }
  parts.push(body.slice(start))
  return parts
}

/** @param {string} text */
const escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** @param {string} glob @returns {RegExp} */
export const globToRegExp = glob => {
  const sources = expandBraces(glob.replace(/^\.\//, '')).map(pattern => {
    let source = ''
    for (let index = 0; index < pattern.length; index += 1) {
      if (pattern.startsWith('**/', index)) {
        source += '(?:.*/)?'
        index += 2
      } else if (pattern.startsWith('**', index)) {
        source += '.*'
        index += 1
      } else if (pattern[index] === '*') {
        source += '[^/]*'
      } else {
        source += escapeRegExp(pattern[index] ?? '')
      }
    }
    return source
  })
  return new RegExp(`^(?:${sources.join('|')})$`)
}

/** @param {string} rootDirectory @returns {string[]} */
const listFiles = rootDirectory => {
  /** @type {string[]} */
  const files = []
  /** @type {string[]} */
  const pending = ['']
  while (pending.length > 0) {
    const relativeDirectory = pending.pop() ?? ''
    const entries = fs.readdirSync(path.join(rootDirectory, relativeDirectory), { withFileTypes: true })
    for (const entry of entries) {
      const relativePath = relativeDirectory === '' ? entry.name : `${relativeDirectory}/${entry.name}`
      if (entry.isDirectory()) {
        if (!ALWAYS_EXCLUDED_DIRECTORIES.has(entry.name)) {
          pending.push(relativePath)
        }
      } else if (entry.isFile()) {
        files.push(relativePath)
      }
    }
  }
  return files
}

/** @param {readonly string[]} files @param {Pick<IConfig, 'include' | 'exclude'>} config @returns {string[]} */
export const selectFiles = (files, config) => {
  const includes = config.include.map(globToRegExp)
  const excludes = config.exclude.map(globToRegExp)
  return files.filter(file => includes.some(pattern => pattern.test(file)) && !excludes.some(pattern => pattern.test(file))).sort(compareText)
}

// ─── 클래스 문자열·style 추출 (CHK-02) ────────────────────────────

// 줄이 바뀌면 문자열이 아닌 것으로 봄(JSX 글자 속 아포스트로피가 파일 끝까지 문자열로 읽히지 않게)
/** @param {string} source @param {number} start @param {boolean} isMultiline @returns {number} */
const findQuoteEnd = (source, start, isMultiline) => {
  const quote = source[start]
  for (let index = start + 1; index < source.length; index += 1) {
    const char = source[index]
    if (char === '\\') {
      index += 1
    } else if (char === quote) {
      return index
    } else if (char === '\n' && !isMultiline) {
      return -1
    }
  }
  return -1
}

/** @param {string} source @param {number} start @param {IStringPiece[]} pieces @returns {number} */
const readTemplate = (source, start, pieces) => {
  let pieceStart = start + 1
  let isJoinedBefore = false
  let index = start + 1
  while (index < source.length) {
    const char = source[index]
    if (char === '\\') {
      index += 2
      continue
    }
    if (char === '`') {
      pieces.push({ text: source.slice(pieceStart, index), offset: pieceStart, isJoinedBefore, isJoinedAfter: false })
      return index + 1
    }
    if (char === '$' && source[index + 1] === '{') {
      pieces.push({ text: source.slice(pieceStart, index), offset: pieceStart, isJoinedBefore, isJoinedAfter: true })
      index = readBracketed(source, index + 1, pieces)
      pieceStart = index
      isJoinedBefore = true
      continue
    }
    index += 1
  }
  return source.length
}

/** @param {string} source @param {number} start @param {IStringPiece[]} pieces @returns {number} */
const readBracketed = (source, start, pieces) => {
  let depth = 0
  let index = start
  while (index < source.length) {
    const char = source[index] ?? ''
    if (char === '"' || char === "'") {
      const end = findQuoteEnd(source, index, false)
      if (end !== -1) {
        pieces.push({ text: source.slice(index + 1, end), offset: index + 1, isJoinedBefore: false, isJoinedAfter: false })
        index = end + 1
        continue
      }
    } else if (char === '`') {
      index = readTemplate(source, index, pieces)
      continue
    } else if (char === '{' || char === '(' || char === '[') {
      depth += 1
    } else if (char === '}' || char === ')' || char === ']') {
      depth -= 1
      if (depth === 0) {
        return index + 1
      }
    }
    index += 1
  }
  return source.length
}

/** @param {string} source @returns {string} */
export const maskComments = source => {
  const chars = source.split('')
  /** @param {number} start @param {number} end */
  const mask = (start, end) => {
    for (let index = start; index < end; index += 1) {
      if (chars[index] !== '\n' && chars[index] !== '\r') {
        chars[index] = ' '
      }
    }
  }
  /** 숫자는 `${` 안 코드의 중괄호 깊이 @type {Array<'template' | number>} */
  const modes = []
  let index = 0
  while (index < source.length) {
    const mode = modes[modes.length - 1]
    const char = source[index]
    const next = source[index + 1]
    if (mode === 'template') {
      if (char === '\\') {
        index += 2
      } else if (char === '`') {
        modes.pop()
        index += 1
      } else if (char === '$' && next === '{') {
        modes.push(0)
        index += 2
      } else {
        index += 1
      }
      continue
    }
    if (char === '/' && next === '/') {
      const lineEnd = source.indexOf('\n', index)
      const end = lineEnd === -1 ? source.length : lineEnd
      mask(index, end)
      index = end
      continue
    }
    if (char === '/' && next === '*') {
      const close = source.indexOf('*/', index + 2)
      const end = close === -1 ? source.length : close + 2
      mask(index, end)
      index = end
      continue
    }
    if (char === '"' || char === "'") {
      const end = findQuoteEnd(source, index, false)
      index = end === -1 ? index + 1 : end + 1
      continue
    }
    if (char === '`') {
      modes.push('template')
    } else if (typeof mode === 'number' && char === '{') {
      modes[modes.length - 1] = mode + 1
    } else if (typeof mode === 'number' && char === '}') {
      if (mode === 0) {
        modes.pop()
      } else {
        modes[modes.length - 1] = mode - 1
      }
    }
    index += 1
  }
  return chars.join('')
}

/** `${...}`에 붙은 조각 끝의 클래스는 미완성 이름이라 제외 @param {readonly IStringPiece[]} pieces @returns {IClassToken[]} */
const toClassTokens = pieces =>
  pieces.flatMap(piece =>
    [...piece.text.matchAll(/\S+/g)]
      .filter(match => {
        const start = match.index ?? 0
        const end = start + match[0].length
        return !(piece.isJoinedBefore && start === 0) && !(piece.isJoinedAfter && end === piece.text.length)
      })
      .map(match => ({ value: match[0], offset: piece.offset + (match.index ?? 0) }))
  )

/** @param {string} code @returns {IClassToken[][]} */
export const extractClassGroups = code => {
  /** @type {Array<{ start: number, end: number, pieces: IStringPiece[] }>} */
  const ranges = []
  for (const match of code.matchAll(/(?<![\w$.-])className\s*=\s*/g)) {
    const valueStart = (match.index ?? 0) + match[0].length
    const char = code[valueStart]
    /** @type {IStringPiece[]} */
    const pieces = []
    let end = valueStart
    if (char === '"' || char === "'") {
      const close = findQuoteEnd(code, valueStart, true)
      if (close === -1) {
        continue
      }
      pieces.push({ text: code.slice(valueStart + 1, close), offset: valueStart + 1, isJoinedBefore: false, isJoinedAfter: false })
      end = close + 1
    } else if (char === '{') {
      end = readBracketed(code, valueStart, pieces)
    } else {
      continue
    }
    ranges.push({ start: match.index ?? 0, end, pieces })
  }
  const isInsideRange = (/** @type {number} */ offset) => ranges.some(range => offset >= range.start && offset < range.end)
  for (const match of code.matchAll(/(?<![\w$.])(?:cn|clsx|cva)\s*\(/g)) {
    const start = match.index ?? 0
    if (isInsideRange(start)) {
      continue
    }
    /** @type {IStringPiece[]} */
    const pieces = []
    const end = readBracketed(code, start + match[0].length - 1, pieces)
    ranges.push({ start, end, pieces })
  }
  return ranges.sort((a, b) => a.start - b.start).map(range => toClassTokens(range.pieces))
}

/** @param {string} code @param {number} start @param {string} stops @returns {number} */
const findTopLevel = (code, start, stops) => {
  let depth = 0
  let index = start
  while (index < code.length) {
    const char = code[index] ?? ''
    if (depth === 0 && stops.includes(char)) {
      return index
    }
    if (char === '"' || char === "'") {
      const end = findQuoteEnd(code, index, false)
      index = end === -1 ? index + 1 : end + 1
      continue
    }
    if (char === '`') {
      index = readTemplate(code, index, [])
      continue
    }
    if (char === '{' || char === '(' || char === '[') {
      depth += 1
    } else if (char === '}' || char === ')' || char === ']') {
      depth -= 1
    }
    index += 1
  }
  return code.length
}

/** @param {string} code @returns {IStyleEntry[]} */
export const extractStyleEntries = code => {
  /** @type {IStyleEntry[]} */
  const entries = []
  for (const match of code.matchAll(/(?<![\w$.-])style\s*=\s*\{\s*\{/g)) {
    const objectStart = (match.index ?? 0) + match[0].length - 1
    const objectEnd = readBracketed(code, objectStart, []) - 1
    let index = objectStart + 1
    while (index < objectEnd) {
      while (index < objectEnd && /[\s,]/.test(code[index] ?? '')) {
        index += 1
      }
      if (index >= objectEnd) {
        break
      }
      const keyMatch = /^(?:([A-Za-z_$][\w$]*)|"([^"\n]*)"|'([^'\n]*)')/.exec(code.slice(index, objectEnd))
      if (keyMatch === null) {
        index = findTopLevel(code, index, ',}') + 1
        continue
      }
      const key = keyMatch[1] ?? keyMatch[2] ?? keyMatch[3] ?? ''
      const keyOffset = keyMatch[1] === undefined ? index + 1 : index
      const afterKey = index + keyMatch[0].length
      const separatorIndex = findTopLevel(code, afterKey, ':,}')
      const valueEnd = code[separatorIndex] === ':' ? findTopLevel(code, separatorIndex + 1, ',}') : separatorIndex
      const valueText = code[separatorIndex] === ':' ? code.slice(separatorIndex + 1, valueEnd) : key
      entries.push({ key, offset: keyOffset, valueText: valueText.trim() })
      index = valueEnd + 1
    }
  }
  return entries
}

// ─── 클래스 해석 (CHK-02 변형 접두사) ─────────────────────────────

/** @param {string} className @returns {{ variants: string[], utility: string }} */
export const parseClassName = className => {
  const parts = []
  let depth = 0
  let start = 0
  for (let index = 0; index < className.length; index += 1) {
    const char = className[index]
    if (char === '[' || char === '(') depth += 1
    else if (char === ']' || char === ')') depth -= 1
    else if (char === ':' && depth === 0) {
      parts.push(className.slice(start, index))
      start = index + 1
    }
  }
  const utility = className
    .slice(start)
    .replace(/^!+|!+$/g, '')
    .replace(/^-/, '')
  return { variants: parts, utility }
}

/** @param {string} utility */
const stripModifier = utility => {
  let depth = 0
  let slashIndex = -1
  for (let index = 0; index < utility.length; index += 1) {
    const char = utility[index]
    if (char === '[' || char === '(') depth += 1
    else if (char === ']' || char === ')') depth -= 1
    else if (char === '/' && depth === 0) slashIndex = index
  }
  return slashIndex === -1 ? utility : utility.slice(0, slashIndex)
}

/** @param {string} utility */
const getArbitraryValue = utility => {
  if (utility.startsWith('[') && utility.endsWith(']')) {
    const body = utility.slice(1, -1)
    return body.slice(body.indexOf(':') + 1)
  }
  const bracketMatch = /^[a-z0-9-]+?-(\[.+\]|\(.+\))$/.exec(utility)
  if (bracketMatch === null) {
    return undefined
  }
  const body = (bracketMatch[1] ?? '').slice(1, -1)
  // 자료형 힌트(`bg-[color:#fff]`)는 떼고 값만 검사
  return body.replace(/^[a-z-]+:(?!\/)/, '')
}

/** @param {string} value */
const hasColorLiteral = value => COLOR_LITERAL_PATTERN.test(value) || CSS_NAMED_COLORS.has(value.trim().toLowerCase())

/** @param {string} utility */
const matchColorUtility = utility => {
  const prefix = COLOR_UTILITY_PREFIXES.find(candidate => utility.startsWith(candidate))
  if (prefix === undefined) {
    return undefined
  }
  const value = utility.slice(prefix.length)
  const basePrefix = prefix.startsWith('border-') ? 'border-' : prefix
  const nonColorPattern = NON_COLOR_VALUE_PATTERNS[basePrefix]
  const isNonColor =
    value === '' || NUMERIC_VALUE_PATTERN.test(value) || (nonColorPattern !== undefined && prefix === basePrefix && nonColorPattern.test(value))
  return isNonColor ? undefined : { prefix, value }
}

// ─── 규칙 적용 (CHK-03) ──────────────────────────────────────────

/** @param {IClassToken} token @param {{ tokens: ReadonlySet<string>, isDomainFile: boolean }} context @returns {IFinding[]} */
const checkClassToken = (token, context) => {
  const { utility } = parseClassName(token.value)
  const baseUtility = stripModifier(utility)
  /** @type {IFinding[]} */
  const findings = []
  /** @param {TRuleId} rule @param {string} message */
  const add = (rule, message) => findings.push({ rule, offset: token.offset, value: token.value, message })
  const arbitraryValue = getArbitraryValue(baseUtility)
  if (arbitraryValue !== undefined) {
    if (hasColorLiteral(arbitraryValue.replace(/_/g, ' '))) {
      add('DS002', RULE_MESSAGES.DS002)
    }
    // CHK-04: 색 임의 값도 임의 값이라 둘 다 걸고 중복 정리에서 DS002만 남김
    add('DS004', RULE_MESSAGES.DS004)
    return findings
  }
  const colorUtility = matchColorUtility(baseUtility)
  if (colorUtility === undefined || ALLOWED_COLOR_VALUES.has(colorUtility.value)) {
    return findings
  }
  if (DEFAULT_PALETTE_PATTERN.test(colorUtility.value)) {
    add('DS001', formatDefaultPaletteMessage(colorUtility.prefix))
  }
  if (context.tokens.size > 0 && !context.tokens.has(colorUtility.value)) {
    add('DS003', RULE_MESSAGES.DS003)
  }
  const isDomainToken = PRICE_TOKEN_PATTERN.test(colorUtility.value) || STATUS_TOKEN_PATTERN.test(colorUtility.value)
  if (isDomainToken && !context.isDomainFile) {
    add('DS006', formatDomainTokenMessage(colorUtility.value))
  }
  return findings
}

/** @param {readonly IClassToken[]} group @returns {IFinding[]} */
const checkFocusIndicator = group => {
  const parsed = group.map(token => ({ token, ...parseClassName(token.value) }))
  const removals = parsed.filter(item => OUTLINE_REMOVAL_UTILITIES.has(item.utility) && !item.variants.includes(FOCUS_VISIBLE_VARIANT))
  const hasFocusIndicator = parsed.some(
    item =>
      item.variants.includes(FOCUS_VISIBLE_VARIANT) && FOCUS_INDICATOR_PATTERN.test(item.utility) && !OUTLINE_REMOVAL_UTILITIES.has(item.utility)
  )
  if (hasFocusIndicator) {
    return []
  }
  return removals.map(item => ({
    rule: /** @type {const} */ ('DS007'),
    offset: item.token.offset,
    value: item.token.value,
    message: RULE_MESSAGES.DS007,
  }))
}

/** @param {readonly IStyleEntry[]} entries @returns {IFinding[]} */
const checkStyleEntries = entries =>
  entries
    .filter(entry => !entry.key.startsWith('--'))
    .filter(entry => STYLE_COLOR_PROPERTY_PATTERN.test(entry.key.replace(/-([a-z])/g, (_match, letter) => letter.toUpperCase())))
    .map(entry => {
      const valueText = entry.valueText.replace(/\s+/g, ' ')
      const shortValue = valueText.length > MAX_STYLE_VALUE_LENGTH ? `${valueText.slice(0, MAX_STYLE_VALUE_LENGTH)}…` : valueText
      return { rule: /** @type {const} */ ('DS005'), offset: entry.offset, value: `${entry.key}: ${shortValue}`, message: RULE_MESSAGES.DS005 }
    })

/** @param {readonly IFinding[]} findings @returns {IFinding[]} */
export const removeDuplicateFindings = findings => {
  /** @type {Map<number, IFinding>} */
  const byOffset = new Map()
  for (const finding of findings) {
    const current = byOffset.get(finding.offset)
    if (current === undefined || RULE_IDS.indexOf(finding.rule) < RULE_IDS.indexOf(current.rule)) {
      byOffset.set(finding.offset, finding)
    }
  }
  return [...byOffset.values()]
}

/** @param {string} source */
const createLocator = source => {
  const lineStarts = [0]
  for (let index = 0; index < source.length; index += 1) {
    if (source[index] === '\n') {
      lineStarts.push(index + 1)
    }
  }
  /** @param {number} offset */
  return offset => {
    let low = 0
    let high = lineStarts.length - 1
    while (low < high) {
      const middle = Math.ceil((low + high) / 2)
      if ((lineStarts[middle] ?? 0) <= offset) low = middle
      else high = middle - 1
    }
    return { line: low + 1, column: offset - (lineStarts[low] ?? 0) + 1 }
  }
}

/** @param {string} source @param {string} file @param {Pick<IConfig, 'tokens' | 'rules'>} config @returns {IViolation[]} */
export const checkSource = (source, file, config) => {
  const code = maskComments(source)
  const context = { tokens: new Set(config.tokens), isDomainFile: file.startsWith(DOMAIN_COMPONENT_DIRECTORY) }
  const groups = extractClassGroups(code)
  const findings = [
    ...groups.flatMap(group => group.flatMap(token => checkClassToken(token, context))),
    ...groups.flatMap(checkFocusIndicator),
    ...checkStyleEntries(extractStyleEntries(code)),
  ].filter(finding => config.rules[finding.rule] !== 'off')
  const locate = createLocator(source)
  return removeDuplicateFindings(findings)
    .map(finding => ({
      rule: finding.rule,
      severity: /** @type {TSeverity} */ (config.rules[finding.rule]),
      file,
      ...locate(finding.offset),
      value: finding.value,
      message: finding.message,
    }))
    .sort(compareViolations)
}

// ─── 출력 (CHK-05) ───────────────────────────────────────────────

/** 로케일 무관 순서용 코드 포인트 비교 @param {string} a @param {string} b */
const compareText = (a, b) => (a < b ? -1 : a > b ? 1 : 0)

/** @param {IViolation} a @param {IViolation} b */
export const compareViolations = (a, b) => compareText(a.file, b.file) || a.line - b.line || a.column - b.column || compareText(a.rule, b.rule)

/** @param {number} count @param {string} word */
const pluralize = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`

/** @param {readonly IViolation[]} violations @param {number} filesChecked @returns {string} */
export const formatHumanReport = (violations, filesChecked) => {
  const locations = violations.map(violation => `${violation.file}:${violation.line}:${violation.column}`)
  const locationWidth = locations.reduce((width, location) => Math.max(width, location.length), 0)
  const lines = violations.map(
    (violation, index) =>
      `${(locations[index] ?? '').padEnd(locationWidth)}  ${violation.severity.padEnd(5)}  ${violation.rule}  ${violation.value} — ${violation.message}`
  )
  const errorCount = violations.filter(violation => violation.severity === 'error').length
  const fileCount = new Set(violations.map(violation => violation.file)).size
  const summary = `${pluralize(violations.length, 'problem')} (${pluralize(errorCount, 'error')}, ${pluralize(violations.length - errorCount, 'warning')}) in ${pluralize(fileCount, 'file')}. ${pluralize(filesChecked, 'file')} checked.`
  return lines.length > 0 ? `${lines.join('\n')}\n\n${summary}` : summary
}

/** @param {readonly IViolation[]} violations @param {number} filesChecked @returns {string} */
export const formatJsonReport = (violations, filesChecked) => {
  const errorCount = violations.filter(violation => violation.severity === 'error').length
  const report = {
    version: OUTPUT_VERSION,
    filesChecked,
    summary: { error: errorCount, warn: violations.length - errorCount },
    violations,
  }
  return JSON.stringify(report, null, 2)
}

// ─── 실행 (CHK-01, CHK-06) ───────────────────────────────────────

/** @param {readonly string[]} argv @returns {number} */
export const main = argv => {
  const parsed = parseArgs(argv)
  if (!parsed.isValid) {
    console.error(`check-design-rules: ${parsed.message}\n\n${HELP}`)
    return EXIT_USAGE_ERROR
  }
  const { options } = parsed
  if (options.isHelp) {
    console.log(HELP)
    return EXIT_OK
  }
  const cwd = path.resolve(options.cwd ?? process.cwd())
  if (!fs.existsSync(cwd) || !fs.statSync(cwd).isDirectory()) {
    console.error(`check-design-rules: 검사할 폴더가 없습니다: ${cwd}`)
    return EXIT_USAGE_ERROR
  }
  const configPath = options.config === undefined ? path.join(cwd, CONFIG_FILE_NAME) : path.resolve(options.config)
  const configResult = readConfigFile(configPath, options.config !== undefined)
  if (!configResult.isValid) {
    console.error(`check-design-rules: ${configResult.message}`)
    return EXIT_USAGE_ERROR
  }
  if (configResult.warning !== undefined) {
    console.error(configResult.warning)
  }
  const files = selectFiles(listFiles(cwd), configResult.config)
  const violations = files
    .flatMap(file => checkSource(fs.readFileSync(path.join(cwd, file), 'utf8'), file, configResult.config))
    .sort(compareViolations)
  console.log(options.isJson ? formatJsonReport(violations, files.length) : formatHumanReport(violations, files.length))
  return violations.some(violation => violation.severity === 'error') ? EXIT_HAS_ERROR : EXIT_OK
}

/** 테스트 import 시 검사 미실행 */
const isEntryPoint = () => {
  const entry = process.argv[1]
  if (entry === undefined) {
    return false
  }
  try {
    return fs.realpathSync(entry) === fs.realpathSync(fileURLToPath(import.meta.url))
  } catch {
    return false
  }
}

if (isEntryPoint()) {
  try {
    process.exitCode = main(process.argv.slice(2))
  } catch (error) {
    // 읽기 오류 등 검사 미완료 실행을 1(error 있음)과 구별
    console.error(`check-design-rules: 검사를 끝내지 못했습니다: ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = EXIT_USAGE_ERROR
  }
}
