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

/** CHK-07. 중괄호 확장 개수는 2의 거듭제곱으로 늘어나 상한 초과 시 설정 오류 */
const MAX_GLOB_EXPANSIONS = 256

/** CHK-07. 정규식 추출 시간이 파일 크기에 비례해 실행 시간 상한용 */
const MAX_FILE_BYTES = 1024 * 1024
const MAX_FILE_SIZE_LABEL = '1 MiB'

/** CHK-07. `.git`은 JSX 없이 크기만 커서 함께 제외 */
const ALWAYS_EXCLUDED_DIRECTORIES = new Set(['node_modules', '.next', 'dist', 'build', '.git'])

/** CHK-03. 긴 접두사 우선 일치 필요(`ring-offset-`가 `ring-`보다 먼저) */
const COLOR_UTILITY_PREFIXES = [
  'text-shadow-',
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
  'text-shadow-': /^(2xs|xs|sm|md|lg|none)$/,
  'text-': /^(xs|sm|base|lg|[2-9]?xl|left|center|right|justify|start|end|wrap|nowrap|balance|pretty|ellipsis|clip|opacity-.+|shadow)$/,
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

/** DS002: `url(...)` 안의 `#fff`는 주소 조각이지 색이 아님 */
const URL_FUNCTION_PATTERN = /url\((?:'[^']*'|"[^"]*"|[^)]*)\)/gi
const QUOTED_TEXT_PATTERN = /'[^']*'|"[^"]*"/g
/** DS002: `--red`(변수)·`tan(`(함수)·`red-500`처럼 이어진 이름은 색 이름에서 제외 */
const VALUE_WORD_PATTERN = /(?<![\w-])[a-z]+(?![\w-]|\s*\()/gi
/** DS002 */
const COLOR_PROPERTY_PATTERN = /(^|-)(color|background|border|outline|shadow|fill|stroke|decoration|caret|accent)(-|$)/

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
/** DS007 */
const INVISIBLE_FOCUS_UTILITY_PATTERN =
  /^(ring-0|ring-inset|ring-transparent|ring-offset(-.+)?|outline-0|outline-transparent|outline-offset(-.+)?|outline-none|outline-hidden)$/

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
  for (const key of ['include', 'exclude']) {
    const globs = /** @type {string[] | undefined} */ (raw[key])
    if (globs?.some(glob => expandBraces(glob) === undefined)) {
      return { isValid: false, message: `${key}의 glob 중괄호 확장 결과가 ${MAX_GLOB_EXPANSIONS}개를 넘습니다` }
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

/** @param {string} pattern @param {number} [limit] @returns {string[] | undefined} */
const expandBraces = (pattern, limit = MAX_GLOB_EXPANSIONS) => {
  const open = pattern.indexOf('{')
  if (open === -1) {
    return limit >= 1 ? [pattern] : undefined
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
        /** @type {string[]} */
        const expanded = []
        for (const option of splitTopLevelCommas(body)) {
          const optionExpanded = expandBraces(`${head}${option}${tail}`, limit - expanded.length)
          if (optionExpanded === undefined) {
            return undefined
          }
          expanded.push(...optionExpanded)
        }
        return expanded
      }
    }
  }
  return limit >= 1 ? [pattern] : undefined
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
  const patterns = expandBraces(glob.replace(/^\.\//, ''))
  if (patterns === undefined) {
    throw new Error(`glob 중괄호 확장 결과가 ${MAX_GLOB_EXPANSIONS}개를 넘습니다: ${glob}`)
  }
  const sources = patterns.map(pattern => {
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

/** @typedef {object} ISourceReader @property {string} source @property {(start: number, isMultiline: boolean) => number} findQuoteEnd */

/** @typedef {object} IBracketScan @property {IStringPiece[]} pieces @property {Map<number, number>} ends */

/** 이름·`)`·`]`·`}`·`>` 뒤의 `/`는 나눗셈이나 닫는 태그로 취급 */
const REGEX_PRECEDING_CHARS = '(,=:[!&|?{};'

/** 회차마다 파일을 한 번 더 읽어 횟수 제한 */
const MAX_TEMPLATE_PASSES = 4

/**
 * 줄바꿈에서 문자열 종료 취급, JSX 글자 속 `Don't`가 파일 끝까지 문자열로 읽히는 것 방지
 * 실패한 따옴표 범위는 다시 찾아도 결과가 같아 재탐색 생략
 * @param {string} source
 * @returns {ISourceReader}
 */
const createSourceReader = source => {
  /** @type {Map<string, { from: number, until: number }>} */
  const lineFailures = new Map()
  /** @type {Map<string, number>} */
  const fileFailures = new Map()
  /** @param {number} start @param {boolean} isMultiline */
  const findQuoteEnd = (start, isMultiline) => {
    const quote = source[start] ?? ''
    const lineFailure = lineFailures.get(quote)
    const isKnownLineFailure = !isMultiline && lineFailure !== undefined && start >= lineFailure.from && start < lineFailure.until
    if (start >= (fileFailures.get(quote) ?? source.length) || isKnownLineFailure) {
      return -1
    }
    for (let index = start + 1; index < source.length; index += 1) {
      const char = source[index]
      if (char === '\\') {
        index += 1
      } else if (char === quote) {
        return index
      } else if (char === '\n' && !isMultiline) {
        lineFailures.set(quote, { from: start, until: index })
        return -1
      }
    }
    fileFailures.set(quote, Math.min(start, fileFailures.get(quote) ?? start))
    return -1
  }
  return { source, findQuoteEnd }
}

/** @returns {IBracketScan} */
const createBracketScan = () => ({ pieces: [], ends: new Map() })

/** @param {ISourceReader} reader @param {number} start @param {IBracketScan} scan @returns {number} */
const readTemplate = (reader, start, scan) => {
  const { source } = reader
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
      scan.pieces.push({ text: source.slice(pieceStart, index), offset: pieceStart, isJoinedBefore, isJoinedAfter: false })
      return index + 1
    }
    if (char === '$' && source[index + 1] === '{') {
      scan.pieces.push({ text: source.slice(pieceStart, index), offset: pieceStart, isJoinedBefore, isJoinedAfter: true })
      index = readBracketed(reader, index + 1, scan)
      if (index === -1) {
        return -1
      }
      pieceStart = index
      isJoinedBefore = true
      continue
    }
    index += 1
  }
  return -1
}

/** 지나간 괄호 짝을 모두 기록, 짝 못 찾은 범위 뒤 괄호의 재읽기 방지 @param {ISourceReader} reader @param {number} start @param {IBracketScan} scan @returns {number} */
const readBracketed = (reader, start, scan) => {
  const { source } = reader
  /** @type {number[]} */
  const openings = []
  let index = start
  while (index < source.length) {
    const char = source[index] ?? ''
    if (char === '"' || char === "'") {
      const end = reader.findQuoteEnd(index, false)
      if (end !== -1) {
        scan.pieces.push({ text: source.slice(index + 1, end), offset: index + 1, isJoinedBefore: false, isJoinedAfter: false })
        index = end + 1
        continue
      }
    } else if (char === '`') {
      index = readTemplate(reader, index, scan)
      if (index === -1) {
        return -1
      }
      continue
    } else if (char === '{' || char === '(' || char === '[') {
      openings.push(index)
    } else if (char === '}' || char === ')' || char === ']') {
      const opening = openings.pop()
      if (opening !== undefined) {
        scan.ends.set(opening, index + 1)
      }
      if (openings.length === 0) {
        return index + 1
      }
    }
    index += 1
  }
  return -1
}

/** @param {readonly IStringPiece[]} pieces @param {number} start @param {number} end */
const slicePieces = (pieces, start, end) => {
  let low = 0
  let high = pieces.length
  while (low < high) {
    const middle = Math.floor((low + high) / 2)
    if ((pieces[middle]?.offset ?? 0) <= start) low = middle + 1
    else high = middle
  }
  const sliced = []
  for (let index = low; index < pieces.length && (pieces[index]?.offset ?? end) < end; index += 1) {
    sliced.push(/** @type {IStringPiece} */ (pieces[index]))
  }
  return sliced
}

/**
 * 짝 없는 `className={`가 많아도 파일을 한 번만 읽도록 실패한 읽기의 괄호 짝 재사용(start 오름차순 호출 전제)
 * @param {ISourceReader} reader
 * @returns {(start: number) => { end: number, pieces: IStringPiece[] } | undefined}
 */
const createRangeReader = reader => {
  /** @type {{ start: number, scan: IBracketScan } | undefined} */
  let failed
  return start => {
    if (failed !== undefined && start > failed.start) {
      const end = failed.scan.ends.get(start)
      return end === undefined ? undefined : { end, pieces: slicePieces(failed.scan.pieces, start, end) }
    }
    const scan = createBracketScan()
    const end = readBracketed(reader, start, scan)
    if (end !== -1) {
      return { end, pieces: scan.pieces }
    }
    failed = { start, scan }
    return undefined
  }
}

/** 같은 줄에서 안 닫히면 -(줄 끝 위치) - 1 반환 @param {string} source @param {number} start @returns {number} */
const findRegexEnd = (source, start) => {
  let isInClass = false
  for (let index = start + 1; index < source.length; index += 1) {
    const char = source[index]
    if (char === '\\') {
      index += 1
    } else if (char === '\n') {
      return -index - 1
    } else if (char === '[') {
      isInClass = true
    } else if (char === ']') {
      isInClass = false
    } else if (char === '/' && !isInClass) {
      return index + 1
    }
  }
  return -source.length - 1
}

/** @param {string} source @param {readonly number[]} plainBackticks @returns {{ masked: string, unclosedBackticks: number[] }} */
const maskCommentsOnce = (source, plainBackticks) => {
  const reader = createSourceReader(source)
  const chars = source.split('')
  /** @param {number} start @param {number} end */
  const mask = (start, end) => {
    for (let index = start; index < end; index += 1) {
      if (chars[index] !== '\n' && chars[index] !== '\r') {
        chars[index] = ' '
      }
    }
  }
  const plainSet = new Set(plainBackticks)
  /** @type {Array<{ kind: 'template', start: number } | { kind: 'code', depth: number }>} */
  const modes = []
  let previous = ''
  let commentCloseMissingFrom = source.length
  let regexFailedUntil = -1
  let index = 0
  while (index < source.length) {
    const mode = modes[modes.length - 1]
    const char = source[index] ?? ''
    const next = source[index + 1]
    if (mode?.kind === 'template') {
      if (char === '\\') {
        index += 2
      } else if (char === '`') {
        modes.pop()
        index += 1
      } else if (char === '$' && next === '{') {
        modes.push({ kind: 'code', depth: 0 })
        index += 2
      } else {
        index += 1
      }
      previous = '`'
      continue
    }
    // 글자와 `:` 바로 뒤의 `//`(`https://`)는 JSX 글자 속 주소로 취급
    if (char === '/' && next === '/' && !(source[index - 1] === ':' && /[A-Za-z]/.test(source[index - 2] ?? ''))) {
      const lineEnd = source.indexOf('\n', index)
      const end = lineEnd === -1 ? source.length : lineEnd
      mask(index, end)
      index = end
      continue
    }
    if (char === '/' && next === '*' && index < commentCloseMissingFrom) {
      const close = source.indexOf('*/', index + 2)
      if (close !== -1) {
        mask(index, close + 2)
        index = close + 2
        continue
      }
      // 닫히지 않은 /*는 JSX 글자(`src/*`)로 보고 유지, 뒤에도 */가 없어 재탐색 생략
      commentCloseMissingFrom = index
    }
    if (char === '/' && next !== '/' && next !== '*' && index >= regexFailedUntil && REGEX_PRECEDING_CHARS.includes(previous)) {
      const end = findRegexEnd(source, index)
      if (end > 0) {
        index = end
        previous = '/'
        continue
      }
      regexFailedUntil = -end - 1
    }
    if (char === '"' || char === "'") {
      const end = reader.findQuoteEnd(index, false)
      index = end === -1 ? index + 1 : end + 1
      previous = char
      continue
    }
    if (char === '`' && !plainSet.has(index)) {
      modes.push({ kind: 'template', start: index })
    } else if (mode?.kind === 'code' && char === '{') {
      mode.depth += 1
    } else if (mode?.kind === 'code' && char === '}') {
      if (mode.depth === 0) {
        modes.pop()
      } else {
        mode.depth -= 1
      }
    }
    if (char.trim() !== '') {
      previous = char
    }
    index += 1
  }
  /** @type {number[]} */
  const unclosedBackticks = []
  for (const item of modes) {
    if (item.kind === 'template') unclosedBackticks.push(item.start)
  }
  return { masked: chars.join(''), unclosedBackticks }
}

/**
 * 줄바꿈 유지로 줄·열 번호 보존
 * 파일 끝까지 안 닫힌 템플릿의 백틱은 JSX 글자로 보고 다시 읽음
 * @param {string} source
 * @returns {string}
 */
export const maskComments = source => {
  /** @type {number[]} */
  let plainBackticks = []
  let result = maskCommentsOnce(source, plainBackticks)
  for (let pass = 1; pass < MAX_TEMPLATE_PASSES && result.unclosedBackticks.length > 0; pass += 1) {
    plainBackticks = [...plainBackticks, ...result.unclosedBackticks].sort((a, b) => a - b)
    result = maskCommentsOnce(source, plainBackticks)
  }
  return result.masked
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

/** 앞 범위 안에서 다시 나온 `className`·`cn(`은 바깥 범위가 이미 담아 생략 @param {string} code @returns {IClassToken[][]} */
export const extractClassGroups = code => {
  const reader = createSourceReader(code)
  const readRange = createRangeReader(reader)
  const starts = [
    ...[...code.matchAll(/(?<![\w$.-])className\s*=\s*/g)].map(match => ({
      start: match.index ?? 0,
      valueStart: (match.index ?? 0) + match[0].length,
    })),
    ...[...code.matchAll(/(?<![\w$.])(?:cn|clsx|cva)\s*\(/g)].map(match => ({
      start: match.index ?? 0,
      valueStart: (match.index ?? 0) + match[0].length - 1,
    })),
  ].sort((a, b) => a.start - b.start)
  /** @type {IClassToken[][]} */
  const groups = []
  let coveredUntil = 0
  for (const { start, valueStart } of starts) {
    const char = code[valueStart]
    if (start < coveredUntil) {
      continue
    }
    if (char === '"' || char === "'") {
      const close = reader.findQuoteEnd(valueStart, true)
      if (close !== -1) {
        groups.push(toClassTokens([{ text: code.slice(valueStart + 1, close), offset: valueStart + 1, isJoinedBefore: false, isJoinedAfter: false }]))
        coveredUntil = close + 1
      }
      continue
    }
    if (char !== '{' && char !== '(') {
      continue
    }
    const range = readRange(valueStart)
    if (range !== undefined) {
      groups.push(toClassTokens(range.pieces))
      coveredUntil = range.end
    }
  }
  return groups
}

/** @param {ISourceReader} reader @param {number} start @param {number} end @param {string} stops @returns {number} */
const findTopLevel = (reader, start, end, stops) => {
  const { source } = reader
  let depth = 0
  let index = start
  while (index < end) {
    const char = source[index] ?? ''
    if (depth === 0 && stops.includes(char)) {
      return index
    }
    if (char === '"' || char === "'") {
      const close = reader.findQuoteEnd(index, false)
      index = close === -1 ? index + 1 : close + 1
      continue
    }
    if (char === '`') {
      const close = readTemplate(reader, index, createBracketScan())
      index = close === -1 ? end : close
      continue
    }
    if (char === '{' || char === '(' || char === '[') {
      depth += 1
    } else if (char === '}' || char === ')' || char === ']') {
      depth -= 1
    }
    index += 1
  }
  return end
}

const STYLE_KEY_PATTERN = /([A-Za-z_$][\w$]*)|"([^"\n]*)"|'([^'\n]*)'/y

/** @param {string} code @returns {IStyleEntry[]} */
export const extractStyleEntries = code => {
  const reader = createSourceReader(code)
  const readRange = createRangeReader(reader)
  /** @type {IStyleEntry[]} */
  const entries = []
  let coveredUntil = 0
  for (const match of code.matchAll(/(?<![\w$.-])style\s*=\s*\{\s*\{/g)) {
    const objectStart = (match.index ?? 0) + match[0].length - 1
    if (objectStart < coveredUntil) {
      continue
    }
    const range = readRange(objectStart)
    if (range === undefined) {
      continue
    }
    coveredUntil = range.end
    const objectEnd = range.end - 1
    let index = objectStart + 1
    while (index < objectEnd) {
      while (index < objectEnd && /[\s,]/.test(code[index] ?? '')) {
        index += 1
      }
      if (index >= objectEnd) {
        break
      }
      STYLE_KEY_PATTERN.lastIndex = index
      const keyMatch = STYLE_KEY_PATTERN.exec(code)
      if (keyMatch === null || index + keyMatch[0].length > objectEnd) {
        index = findTopLevel(reader, index, objectEnd, ',}') + 1
        continue
      }
      const key = keyMatch[1] ?? keyMatch[2] ?? keyMatch[3] ?? ''
      const keyOffset = keyMatch[1] === undefined ? index + 1 : index
      const afterKey = index + keyMatch[0].length
      const separatorIndex = findTopLevel(reader, afterKey, objectEnd, ':,}')
      const isKeyValue = code[separatorIndex] === ':'
      const valueEnd = isKeyValue ? findTopLevel(reader, separatorIndex + 1, objectEnd, ',}') : separatorIndex
      const valueText = isKeyValue ? code.slice(separatorIndex + 1, valueEnd) : key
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

/** @param {string} utility @returns {{ value: string, isColorContext: boolean } | undefined} */
const getArbitraryValue = utility => {
  if (utility.startsWith('[') && utility.endsWith(']')) {
    const body = utility.slice(1, -1)
    const colonIndex = body.indexOf(':')
    return { value: body.slice(colonIndex + 1), isColorContext: colonIndex > 0 && COLOR_PROPERTY_PATTERN.test(body.slice(0, colonIndex)) }
  }
  const bracketMatch = /^[a-z0-9-]+?-(\[.+\]|\(.+\))$/.exec(utility)
  if (bracketMatch === null) {
    return undefined
  }
  const body = (bracketMatch[1] ?? '').slice(1, -1)
  // 자료형 힌트(`bg-[color:#fff]`)는 떼고 값만 검사
  return { value: body.replace(/^[a-z-]+:(?!\/)/, ''), isColorContext: COLOR_UTILITY_PREFIXES.some(prefix => utility.startsWith(prefix)) }
}

/** 색 유틸리티 합성 값은 낱말마다, 그 밖의 유틸리티는 값 전체가 색 이름일 때만 검사 @param {string} value @param {boolean} isColorContext */
const hasColorLiteral = (value, isColorContext) => {
  const withoutUrls = value.replace(URL_FUNCTION_PATTERN, ' ')
  if (COLOR_LITERAL_PATTERN.test(withoutUrls) || CSS_NAMED_COLORS.has(value.trim().toLowerCase())) {
    return true
  }
  return (
    isColorContext &&
    [...withoutUrls.replace(QUOTED_TEXT_PATTERN, ' ').matchAll(VALUE_WORD_PATTERN)].some(match => CSS_NAMED_COLORS.has(match[0].toLowerCase()))
  )
}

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
    if (hasColorLiteral(arbitraryValue.value.replace(/_/g, ' '), arbitraryValue.isColorContext)) {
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
      item.variants.includes(FOCUS_VISIBLE_VARIANT) &&
      FOCUS_INDICATOR_PATTERN.test(item.utility) &&
      !INVISIBLE_FOCUS_UTILITY_PATTERN.test(stripModifier(item.utility))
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
  // BOM 제거로 1행 열 번호 밀림 방지
  const text = source.startsWith('\uFEFF') ? source.slice(1) : source
  const code = maskComments(text)
  const context = { tokens: new Set(config.tokens), isDomainFile: file.startsWith(DOMAIN_COMPONENT_DIRECTORY) }
  const groups = extractClassGroups(code)
  const findings = [
    ...groups.flatMap(group => group.flatMap(token => checkClassToken(token, context))),
    ...groups.flatMap(checkFocusIndicator),
    ...checkStyleEntries(extractStyleEntries(code)),
  ].filter(finding => config.rules[finding.rule] !== 'off')
  const locate = createLocator(text)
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

/** 사람용 출력에서 터미널 제어 문자 실행 방지, `--json`은 JSON 이스케이프 담당 @param {string} text */
export const escapeControlCharacters = text =>
  text.replace(/[^\x20-\x7e\u00a0-\uffff]/g, char => `\\x${char.charCodeAt(0).toString(16).padStart(2, '0')}`)

/** @param {number} count @param {string} word */
const pluralize = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`

/** @param {readonly IViolation[]} violations @param {number} filesChecked @returns {string} */
export const formatHumanReport = (violations, filesChecked) => {
  const locations = violations.map(violation => `${escapeControlCharacters(violation.file)}:${violation.line}:${violation.column}`)
  const locationWidth = locations.reduce((width, location) => Math.max(width, location.length), 0)
  const lines = violations.map(
    (violation, index) =>
      `${(locations[index] ?? '').padEnd(locationWidth)}  ${violation.severity.padEnd(5)}  ${violation.rule}  ${escapeControlCharacters(violation.value)} — ${violation.message}`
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
  const files = selectFiles(listFiles(cwd), configResult.config).filter(file => {
    const size = fs.statSync(path.join(cwd, file)).size
    if (size <= MAX_FILE_BYTES) {
      return true
    }
    console.error(
      `경고: ${escapeControlCharacters(file)}은 ${MAX_FILE_SIZE_LABEL}(${MAX_FILE_BYTES} bytes)를 넘어 검사하지 않았습니다 (${size} bytes)`
    )
    return false
  })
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
