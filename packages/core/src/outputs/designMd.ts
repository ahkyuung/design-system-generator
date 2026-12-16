import type { IOklch } from '../color/color.interface'
import { formatOklch, oklchToHex } from '../color/oklch'
import type { TCheckStatus } from '../contrast-checks.constant'
import { CHECK_STATUSES } from '../contrast-checks.constant'
import { DEFAULT_PRICE_CONVENTION, RADIUS_VALUES } from '../input'
import type { TPalette } from '../palette'
import { DOMAIN_PALETTE_NAMES, PALETTE_STEPS } from '../palette.constant'
import { SHADCN_ADD_COMMAND } from '../registry/registry.constant'
import type { TMode, TTokenName } from '../tokens.constant'
import { CORE_TOKEN_SOURCES, MODES, PRICE_TOKEN_SOURCES, STATUS_TOKEN_SOURCES, WHITE } from '../tokens.constant'
import type { IModeColorSources, TColorSource } from '../tokens.interface'
import {
  CHECK_COMMAND,
  EXAMPLE_GLOBALS_CSS_PATH,
  EXAMPLE_THEME_CSS_IMPORT,
  GENERATOR_NAME,
  PRICE_CONVENTION_DESCRIPTIONS,
  TAILWIND_CSS_IMPORT,
  THEME_CSS_PATH,
} from './outputs.constant'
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

const createInstallSection = (context: Readonly<IOutputContext>): string[] => {
  const isFinance = context.input.domain === 'finance'
  const registryComponentLine = isFinance
    ? [
        '- `status-badge`, `price-text` 항목은 `utils`(`cn`)와 `theme` 항목을 `registryDependencies`로 적어 둔다. `status-badge`는 `class-variance-authority`를 `dependencies`로도 적어 둔다.',
      ]
    : []
  const componentSteps = isFinance
    ? [
        [
          '`StatusBadge`는 `@/lib/utils`의 `cn`과 `class-variance-authority`를, `PriceText`는 `cn`을 쓴다. shadcn으로 초기화한 프로젝트에는 둘 다 있다. 없으면 먼저 준비한다.',
        ],
      ]
    : []
  const copySteps: string[][] = [
    [`결과물 파일을 경로 그대로 프로젝트 루트에 복사한다(예: \`${THEME_CSS_PATH}\`).`],
    [
      `전역 CSS에서 \`${TAILWIND_CSS_IMPORT}\` 다음 줄에 \`theme.css\`를 불러온다. 경로는 전역 CSS 파일에서 \`${THEME_CSS_PATH}\`까지의 상대 경로라 전역 CSS 위치에 따라 다르다. Next.js 기본 위치인 \`${EXAMPLE_GLOBALS_CSS_PATH}\`이면 다음과 같다.`,
      '',
      '```css',
      TAILWIND_CSS_IMPORT,
      EXAMPLE_THEME_CSS_IMPORT,
      '```',
    ],
    [
      '전역 CSS에 shadcn 기본 `@custom-variant dark`, `:root`, `.dark`, `@theme inline` 블록이 있으면 지운다. `theme.css`가 같은 블록을 생성 토큰으로 준다. 남겨 두면 뒤에 오는 기본 `:root`·`.dark` 값이 생성 토큰을 덮어쓴다. `@layer base`는 그대로 둔다. 생성 토큰에 없는 기본 변수(`chart-*`, `sidebar-*` 등)를 쓰는 컴포넌트가 있으면 그 변수만 남긴다.',
    ],
    ...componentSteps,
    [`\`${CHECK_COMMAND}\`를 실행해 error 0을 확인한다.`],
  ]
  const toListItem = ([first = '', ...rest]: readonly string[], index: number) => [
    `${index + 1}. ${first}`,
    ...rest.map(line => (line === '' ? '' : `   ${line}`)),
  ]
  return [
    '## 설치',
    '',
    '결과물을 프로젝트에 넣는 방법은 두 가지다. 어느 쪽이든 Tailwind v4와 shadcn을 쓰는 프로젝트(`@/` 별칭, `src/` 폴더)를 가정한다.',
    '',
    '### shadcn 레지스트리로 설치',
    '',
    `생성기 결과 화면에 항목마다 설치 명령(\`${SHADCN_ADD_COMMAND} <항목 주소>\`)이 있다. 주소는 생성한 곳에 따라 달라서 이 문서에는 적지 않는다.`,
    '',
    '- 파일은 이 결과물과 같은 경로(프로젝트 루트 기준)로 들어간다.',
    `- \`theme\` 항목은 \`${THEME_CSS_PATH}\` 파일과 같은 값을 \`cssVars\`(light·dark·theme)로도 담고 있다. shadcn 레지스트리 항목 스키마는 \`cssVars\`를 프로젝트의 CSS 변수에 합쳐지는 값으로 설명한다.`,
    ...registryComponentLine,
    '',
    '설치한 뒤 전역 CSS에 생성 토큰 값(예: `--primary`)이 들어갔는지 확인한다. 들어가지 않았으면 아래 2·3단계대로 `theme.css`를 연결한다.',
    '',
    '### 파일을 직접 복사해 설치',
    '',
    ...copySteps.flatMap(toListItem),
    '',
  ]
}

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
  // OUT-04 6: 생성한 곳에 따라 결과가 달라지지 않게 생성기 주소·ID 제외
  return [
    '## 다시 생성하기',
    '',
    `${GENERATOR_NAME} ${generatorVersion}에 아래 입력을 넣으면 같은 결과물이 나온다. 결과물 파일은 직접 고치지 말고 입력을 바꿔 다시 생성한다.`,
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
    `이 디자인 시스템의 설명서다. 생성: ${GENERATOR_NAME} ${context.generatorVersion}. 에이전트용 규칙은 \`AGENTS.md\`, 테마는 \`${THEME_CSS_PATH}\`에 있다.`,
    '',
    ...createInstallSection(context),
    ...createInputSection(context),
    ...createPaletteSection(context),
    ...createTokenSection(context),
    ...createReportSection(context),
    ...createRegenerateSection(context),
  ])
