import type { IOklch } from '../color/color.interface'
import { formatOklch, oklchToHex } from '../color/oklch'
import type { TCheckStatus } from '../contrast-checks.constant'
import { CHECK_STATUSES } from '../contrast-checks.constant'
import { GENERATOR_MAJOR } from '../generator.constant'
import { DEFAULT_PRICE_CONVENTION, RADIUS_VALUES } from '../input'
import type { TPalette } from '../palette'
import { DOMAIN_PALETTE_NAMES, PALETTE_STEPS } from '../palette.constant'
import type { TMode, TTokenName } from '../tokens.constant'
import { CORE_TOKEN_SOURCES, MODES, PRICE_TOKEN_SOURCES, STATUS_TOKEN_SOURCES, WHITE } from '../tokens.constant'
import type { IModeColorSources, TColorSource } from '../tokens.interface'
import { GENERATOR_NAME, PRICE_CONVENTION_DESCRIPTIONS } from './outputs.constant'
import type { IOutputContext } from './outputs.interface'
import { getTokenColor, getTokenNames, toFileContent } from './outputs.util'

const CHECK_STATUS_LABELS = {
  pass: '통과',
  adjusted: '보정',
  warn: '경고',
  fail: '실패',
} as const satisfies Record<TCheckStatus, string>

const NOTICE_STATUSES = ['fail', 'warn', 'adjusted'] as const satisfies readonly TCheckStatus[]

const formatSource = (source: TColorSource, color: Readonly<IOklch>): string => {
  if (source === 'white') return 'white'
  if (source === 'brandColor') return '입력 색'
  if (source === 'whiteOrNeutral950') {
    // SEM-01: 고정 글자색은 보정으로 옮겨지지 않아 최종 색으로 구분 가능
    return formatOklch(color) === formatOklch(WHITE) ? 'white' : 'neutral-950'
  }
  const [paletteName, step] = source
  return `${paletteName}-${step}`
}

const getTokenSources = (context: Readonly<IOutputContext>): Record<TTokenName, IModeColorSources> => ({
  ...CORE_TOKEN_SOURCES,
  ...PRICE_TOKEN_SOURCES[context.input.priceConvention ?? DEFAULT_PRICE_CONVENTION],
  ...STATUS_TOKEN_SOURCES,
})

const createInputSection = (context: Readonly<IOutputContext>): string[] => {
  const { input } = context
  const conventionRow = input.priceConvention
    ? [`| 가격 표기 관례 | \`${input.priceConvention}\` (${PRICE_CONVENTION_DESCRIPTIONS[input.priceConvention]}) |`]
    : []
  return [
    '## 입력값',
    '',
    '| 항목 | 값 |',
    '|---|---|',
    `| 이름 | \`${input.name}\` |`,
    `| 브랜드 색 | \`${input.brandColor}\` |`,
    `| 도메인 | \`${input.domain}\` |`,
    ...conventionRow,
    `| 둥글기 | \`${input.radius}\` (\`--radius: ${RADIUS_VALUES[input.radius]}\`) |`,
    '',
  ]
}

const createPaletteTable = (name: string, palette: Readonly<TPalette>): string[] => [
  `### ${name}`,
  '',
  '| 단계 | OKLCH | hex |',
  '|---|---|---|',
  ...PALETTE_STEPS.map(step => `| ${step} | \`${formatOklch(palette[step])}\` | \`${oklchToHex(palette[step])}\` |`),
  '',
]

const createPaletteSection = (context: Readonly<IOutputContext>): string[] => {
  const { palettes } = context
  const domainTables = DOMAIN_PALETTE_NAMES.flatMap(name => {
    const palette = palettes[name]
    return palette ? createPaletteTable(name, palette) : []
  })
  return [
    '## 팔레트',
    '',
    '토큰이 가리키는 원본 색이다. `theme.css`에는 내보내지 않으므로 화면 코드에서 직접 쓰지 않는다.',
    '',
    ...createPaletteTable('brand', palettes.brand),
    ...createPaletteTable('neutral', palettes.neutral),
    ...domainTables,
  ]
}

const createTokenSection = (context: Readonly<IOutputContext>): string[] => {
  const { tokens, report } = context
  const adjustedKeys = new Set(report.checks.flatMap(check => (check.adjustedToken ? [`${check.mode}:${check.adjustedToken}`] : [])))
  const formatCell = (name: TTokenName, mode: TMode, source: TColorSource) => {
    const color = getTokenColor(tokens[mode], name)
    const sourceLabel = formatSource(source, color)
    const adjustedMark = adjustedKeys.has(`${mode}:${name}`) ? ' (보정됨)' : ''
    return `\`${formatOklch(color)}\` | ${sourceLabel}${adjustedMark}`
  }
  const tokenSources = getTokenSources(context)
  const rows = getTokenNames(context.input).map(name => {
    const sources = tokenSources[name]
    return `| \`${name}\` | ${formatCell(name, 'light', sources.light)} | ${formatCell(name, 'dark', sources.dark)} |`
  })
  return [
    '## 토큰',
    '',
    '출처의 `(보정됨)`은 대비 기준을 맞추려고 팔레트 단계에서 밝기를 옮긴 값이라는 뜻이다.',
    '',
    '| 토큰 | light | light 출처 | dark | dark 출처 |',
    '|---|---|---|---|---|',
    ...rows,
    '',
  ]
}

const createReportSection = (context: Readonly<IOutputContext>): string[] => {
  const { checks, passed } = context.report
  const count = (status: TCheckStatus) => checks.filter(check => check.status === status).length
  const pairCount = new Set(checks.map(check => `${check.foreground}/${check.background}`)).size
  const statusCounts = CHECK_STATUSES.map(status => `${CHECK_STATUS_LABELS[status]}(${status}) ${count(status)}`).join(', ')
  const noticeRows = NOTICE_STATUSES.flatMap(status =>
    checks
      .filter(check => check.status === status)
      .map(check => {
        const change = check.from && check.to ? `\`${check.adjustedToken ?? ''}\`: \`${check.from}\` → \`${check.to}\`` : '-'
        const pair = `\`${check.foreground}\` / \`${check.background}\``
        return `| ${CHECK_STATUS_LABELS[status]} | ${pair} | ${check.mode} | ${check.ratio} | ${check.required} | ${change} |`
      })
  )
  const noticeTable =
    noticeRows.length > 0
      ? ['| 결과 | 글자 / 배경 | 모드 | 대비 | 기준 | 보정 (토큰: 전 → 후) |', '|---|---|---|---|---|---|', ...noticeRows]
      : ['없음.']
  return [
    '## 대비 리포트',
    '',
    'WCAG 2.x 대비비로 검사했다. 글자는 4.5, 글자가 아닌 요소(`ring`, `border`, `input`)는 3.0이 기준이다.',
    '',
    `- 결과: ${passed ? '통과' : '실패'} (실패 ${count('fail')}개)`,
    `- 전체 검사: ${checks.length}개 (검사 쌍 ${pairCount}개 × ${MODES.join('·')})`,
    `- ${statusCounts}`,
    '',
    '### 보정·경고·실패 항목',
    '',
    ...noticeTable,
    '',
  ]
}

const createRegenerateSection = (context: Readonly<IOutputContext>): string[] => {
  const { input, generatorVersion } = context
  // 입력 객체의 키 순서에 기대지 않고 INormalizedInput 선언 순서로 고정
  const orderedInput = {
    brandColor: input.brandColor,
    name: input.name,
    domain: input.domain,
    ...(input.priceConvention ? { priceConvention: input.priceConvention } : {}),
    radius: input.radius,
  }
  // TODO(T11): 배포 주소가 정해지면 생성기 URL과 공유 주소 안내 추가
  return [
    '## 다시 생성하기',
    '',
    `${GENERATOR_NAME} ${generatorVersion}에 아래 입력을 넣으면 같은 결과물이 나온다. 결과물 파일은 직접 고치지 말고 입력을 바꿔 다시 생성한다.`,
    `디자인 시스템 ID는 이 입력과 생성기 주 버전(${GENERATOR_MAJOR})으로 정해지므로, 같은 입력이면 같은 ID와 공유 주소가 나온다.`,
    '',
    '```json',
    JSON.stringify(orderedInput, null, 2),
    '```',
  ]
}

export const designMd = (context: Readonly<IOutputContext>): string =>
  toFileContent([
    `# ${context.input.name} 디자인 시스템`,
    '',
    `이 디자인 시스템의 설명서다. 생성: ${GENERATOR_NAME} ${context.generatorVersion}. 에이전트용 규칙은 \`AGENTS.md\`, 테마는 \`src/styles/theme.css\`에 있다.`,
    '',
    ...createInputSection(context),
    ...createPaletteSection(context),
    ...createTokenSection(context),
    ...createReportSection(context),
    ...createRegenerateSection(context),
  ])
