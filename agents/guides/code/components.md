# 컴포넌트 (COMP)

React 컴포넌트와 Next.js 라우트 파일을 쓰는 방법. 훅은 [hooks.md](hooks.md), 상태를 어디 둘지는 [state.md](state.md), 데이터를 서버에서 읽는 방법은 [server.md](server.md) SRV-07.
색·간격 같은 시각 규칙은 [UI 가이드](../ui/README.md)와 checker 규칙([domain/checker.md](../domain/checker.md) `DS001`~`DS007`)이 정한다.

## COMP-01. 선언과 export

| 위치 | 모양 |
|---|---|
| `features/**`, `app/**`의 `page.tsx`·`layout.tsx` | `export default function Name({ a, b }: INameProps)` |
| `components/ui/` (shadcn), `components/domain/` | named export `export function StatusBadge(...)` |

- props는 시그니처에서 구조분해한다. 본문에서 `props.x`로 쓰지 않는다.
- `React.FC`·`FC<>`를 쓰지 않는다. 컴포넌트를 화살표 함수로 export하지 않는다.

```tsx
// ✅
export default function ContrastSummary({ report }: IContrastSummaryProps) {

// ❌
export const ContrastSummary: React.FC<IContrastSummaryProps> = props => {
```

검사: code-reviewer

## COMP-02. 파일 안 순서

import → props interface → 모듈 상수·헬퍼 → export하는 컴포넌트 → 이 파일에서만 쓰는 하위 컴포넌트(export하지 않음).
props interface는 다른 파일도 쓸 때만 `Name.interface.ts`로 옮긴다([files.md](files.md) FILE-03).

```tsx
import type { IContrastReport } from '@dsg/core'

interface IContrastSummaryProps {
  report: IContrastReport
}

const STATUS_ORDER = ['fail', 'warn', 'adjusted', 'pass'] as const

export default function ContrastSummary({ report }: IContrastSummaryProps) { /* ... */ }
```

검사: code-reviewer

## COMP-03. `forwardRef`를 쓰지 않는다

React 19에서는 `ref`가 일반 prop이다. 새 코드에서 `forwardRef`를 쓰지 않는다. shadcn CLI가 만든 `components/ui/` 파일은 손대지 않는다.

```tsx
// ✅
interface IHexInputProps extends ComponentProps<'input'> {
  hasError: boolean
}
export function HexInput({ ref, hasError, ...props }: IHexInputProps) {
  return <input ref={ref} aria-invalid={hasError} {...props} />
}

// ❌
export const HexInput = forwardRef<HTMLInputElement, IHexInputProps>((props, ref) => <input ref={ref} {...props} />)
```

검사: code-reviewer (자동화 후보: Biome `nursery/noReactForwardRef`)

## COMP-04. 본문 순서

훅 → 파생 값 → 핸들러(`handleX`) → 이펙트 → 조기 return → JSX.

```tsx
export default function FileExport({ files }: IFileExportProps) {
  const selectedPath = useExportStore(s => s.selectedPath)
  const selectFile = useExportStore(s => s.selectFile)
  const { copy, isCopied } = useCopyToClipboard()

  const selectedFile = files.find(file => file.path === selectedPath) ?? files[0]

  const handleCopyClick = () => {
    if (selectedFile) copy(selectedFile.content)
  }

  if (!selectedFile) return null

  return ( /* ... */ )
}
```

검사: code-reviewer

## COMP-05. `&&` 왼쪽은 불리언만

숫자·문자열이 `&&` 왼쪽에 오면 `0`이나 `''`이 화면에 찍힌다. 불리언이 아니면 비교식으로 바꾸거나 삼항 + `null`을 쓴다.

```tsx
// ✅
{report.checks.length > 0 && <ContrastReportTable checks={report.checks} />}
{check.adjustedToken ? <AdjustedCell check={check} /> : null}

// ❌ 검사 수가 0이면 '0'이 보인다
{report.checks.length && <ContrastReportTable checks={report.checks} />}
{check.adjustedToken && <AdjustedCell check={check} />}
```

검사: code-reviewer (자동화 후보: Biome `nursery/noLeakedRender`)

## COMP-06. 조건에 이름을 붙이고, 삼항을 겹치지 않는다

두 개 이상 조건을 합친 식은 NAME-04 이름의 변수로 뺀다. 중첩 삼항은 조회 객체(TS-03)나 조기 return으로 바꾼다.

```tsx
// ✅
const isFinance = input.domain === 'finance'
const icon = CHECK_STATUS_ICON[check.status]

// ❌
{check.status === 'fail' ? <XIcon /> : check.status === 'warn' ? <AlertIcon /> : <CheckIcon />}
```

검사: code-reviewer (자동화 후보: Biome `style/noNestedTernary`)

## COMP-07. 메모이제이션은 이유가 있을 때만

`useMemo`·`useCallback`·`memo`를 기본으로 붙이지 않는다. 다음 중 하나일 때만 쓰고, 바로 위에 이유를 한 줄 적는다.
1. 이펙트나 `memo` 자식의 의존성으로 쓰여 참조가 같아야 한다.
2. 측정해서 느린 것을 확인했다(측정 방법을 주석에 적는다).

```tsx
// ✅
const sortedChecks = sortChecks(report.checks)

// ❌ 이유 없는 메모
const sortedChecks = useMemo(() => sortChecks(report.checks), [report.checks])
const handleCopyClick = useCallback(() => copy(content), [copy, content])
```

검사: code-reviewer

## COMP-08. 목록 `key`는 항목의 고유값

인덱스 key는 순서가 바뀌지 않는 고정 목록에만 쓴다. 리포트 표처럼 정렬되는 목록(`WEB-05`)은 고유값을 쓴다.

```tsx
// ✅
{PALETTE_STEPS.map(step => <Swatch key={step} step={step} color={palette[step]} />)}
{sortedChecks.map(check => <ReportRow key={`${check.foreground}/${check.background}/${check.mode}`} check={check} />)}

// ❌ 정렬되는 목록에 인덱스
{sortedChecks.map((check, index) => <ReportRow key={index} check={check} />)}
```

검사: code-reviewer (Biome `suspicious/noArrayIndexKey`는 꺼져 있다)

## COMP-09. 서버 컴포넌트가 기본이다

- `page.tsx`, `layout.tsx`와 상호작용이 없는 컴포넌트는 서버 컴포넌트로 둔다.
- `'use client'`는 상태·이벤트·브라우저 API가 필요한 **가장 작은 컴포넌트 파일**에만 붙인다. 훅·유틸·스토어 파일에는 붙이지 않는다.
- 클라이언트 컴포넌트에는 직렬화할 수 있는 props(JSON 값)만 넘긴다. 함수·클래스 인스턴스를 넘기지 않는다.
- 클라이언트 컴포넌트는 `server/`를 import하지 않는다([server.md](server.md) SRV-01).

```tsx
// ✅ 복사 버튼만 클라이언트
// features/export/components/CopyButton.tsx
'use client'

// ❌ 결과 화면 전체를 클라이언트로
// app/design-systems/[id]/page.tsx
'use client'
```

검사: Next.js 빌드(서버 전용 모듈 import 시 실패), code-reviewer

## COMP-10. 라우트 파일은 얇게

`page.tsx`·`layout.tsx`는 params를 읽고, 데이터를 받아, 기능 컴포넌트에 넘기기만 한다. 로직·JSX 세부는 `features/`에 둔다.
없는 리소스는 `notFound()`, 로딩·오류는 같은 폴더의 `loading.tsx`·`error.tsx`로 처리한다.

```tsx
interface IDesignSystemPageProps {
  params: Promise<{ id: string }>
}

export default async function DesignSystemPage({ params }: IDesignSystemPageProps) {
  const { id } = await params
  const designSystem = await loadDesignSystem(id)
  if (!designSystem) notFound()

  return <DesignSystemResult designSystem={designSystem} />
}
```

검사: code-reviewer

## COMP-11. props 모양

- `children`은 `children: ReactNode`로 props interface에 적는다. 필수면 `?`를 붙이지 않는다(`StatusBadge`, `OUT-06`).
- `{...props}` 전달은 `components/ui`·`components/domain`처럼 HTML 요소를 감싸는 컴포넌트에서만 쓴다. 기능 컴포넌트는 받을 props를 하나씩 적는다.
- `className`은 `cn()`(`@/lib/utils`)으로 합친다. 문자열 연결·템플릿 리터럴로 합치지 않는다.
- 색은 토큰 유틸리티만 쓰고 인라인 `style`에 색을 넣지 않는다. CSS 변수 주입만 허용한다(`DS005`, `WEB-03`, `WEB-07`).

검사: checker(`node packages/checker/src/check-design-rules.mjs --cwd apps/web`), code-reviewer

## COMP-12. 크기

컴포넌트 파일이 200줄을 넘으면 나눈다([files.md](files.md) FILE-03). 같이 실행되지 않는 분기(금융 전용 미리보기 등)는 별도 컴포넌트로 뗀다.

검사: code-reviewer
