export const TASK_KINDS = ['feature', 'bugfix', 'refactor', 'test', 'e2e', 'docs', 'harness', 'deps', 'question', 'other'] as const
export type TTaskKind = (typeof TASK_KINDS)[number]

export const COMPLEXITIES = ['simple', 'complex'] as const
export type TComplexity = (typeof COMPLEXITIES)[number]

export const MODELS = ['opus', 'sonnet', 'haiku'] as const
export type TModel = (typeof MODELS)[number]

export const EFFORTS = ['low', 'medium', 'high'] as const
export type TEffort = (typeof EFFORTS)[number]

export interface IJudgement {
  kind: TTaskKind
  complexity: TComplexity
  model: TModel
  effort: TEffort
  confidence: number
}

export interface IRecommendation {
  model: TModel
  effort: TEffort
}

export const KIND_DESCRIPTIONS = {
  feature: '새 기능 구현 (core·checker·화면·API)',
  bugfix: '버그 수정',
  refactor: '동작을 바꾸지 않는 구조 개선',
  test: '단위·통합 테스트 작성·수정',
  e2e: 'Playwright E2E 스펙 작성·수정·정리',
  docs: '문서 작성·수정',
  harness: '훅·스킬·에이전트 정의·하네스 도구 수정',
  deps: '패키지 추가·업데이트·제거',
  question: '코드 변경 없는 질문·조사·설명',
  other: '위에 해당하지 않음',
} as const satisfies Record<TTaskKind, string>

export const COMPLEXITY_CRITERIA = [
  '요구가 한 가지로 읽히는가? 아니면 복잡',
  '한 도메인(패키지·화면) 안에 갇히는가? 여러 곳에 걸치면 복잡',
  '틀리면 데이터나 생성 결과(토큰 값, 대비 보정, ID 규칙, DB)가 상하는가? 그렇다면 복잡',
  '기존 패턴을 그대로 따라가는가? 새 패턴을 만들면 복잡',
] as const

export const KIND_HINTS = {
  feature: {
    row: 'core·checker 구현 / 화면 / API·DB',
    docs: ['agents/guides/workflow.md', 'agents/guides/domain/README.md', 'agents/guides/code/README.md'],
  },
  bugfix: { row: '작업 방식 + 해당 도메인', docs: ['agents/guides/workflow.md', 'agents/sensors/checks.md'] },
  refactor: { row: '리팩터링', docs: ['agents/guides/refactoring/README.md'] },
  test: { row: '단위·통합 테스트', docs: ['agents/sensors/test-authoring/README.md', 'agents/sensors/checks.md'] },
  e2e: { row: 'E2E 작성·수정', docs: ['agents/sensors/test-authoring/README.md', 'agents/sensors/test-authoring/e2e-common.md'] },
  docs: { row: '표에서 가장 가까운 행', docs: ['AGENTS.md'] },
  harness: { row: '하네스 자체 수정', docs: ['agents/sensors/skill-evals.md', '.claude/jev/docs/2026-12-16-harness-design.md'] },
  deps: { row: '의존성', docs: ['agents/sensors/environment/dependencies.md'] },
  question: { row: '표에서 가장 가까운 행', docs: [] },
  other: { row: '표에 없는 작업 (보고에 명시)', docs: ['AGENTS.md'] },
} as const satisfies Record<TTaskKind, { row: string; docs: readonly string[] }>

const LIGHT_KINDS: readonly TTaskKind[] = ['question', 'other']

export const recommendFor = (kind: TTaskKind, complexity: TComplexity): IRecommendation => {
  if (complexity === 'complex') return { model: 'opus', effort: 'high' }
  if (LIGHT_KINDS.includes(kind)) return { model: 'haiku', effort: 'low' }
  return { model: 'sonnet', effort: 'medium' }
}

export const RUBRIC_HEADER =
  '[jev 라우터 · claude 모드] 판정 모델 없음 — 아래 기준으로 세션 모델이 직접 판단한다 (정본: agents/guides/orchestration.md §2)'

export const buildRubricText = (): string =>
  [
    RUBRIC_HEADER,
    `- 작업 종류: ${TASK_KINDS.join(' | ')}`,
    '- 복잡도: 하나라도 복잡이면 complex, 애매하면 complex',
    ...COMPLEXITY_CRITERIA.map((criterion, index) => `  ${index + 1}. ${criterion}`),
    '- 배정: complex → opus/high · 정형 구현·탐색 → sonnet/medium · 단순 변환·질문 → haiku/low',
    '- 상한: opus effort high (xhigh·max 금지). 위임 시 model 필수, 서브에이전트는 보고 첫 줄에 실제 모델 ID',
    '- 읽을 문서: AGENTS.md 표에서 작업 범위 행을 고른다',
  ].join('\n')
