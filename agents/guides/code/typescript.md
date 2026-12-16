# TypeScript (TS)

`tsconfig.base.json`이 `strict`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`를 켠다. 이 파일은 컴파일러가 막지 못하는 선택을 정한다. 타입 이름의 접두사는 [naming.md](naming.md) NAME-02.

## TS-01. 객체 모양은 interface, 나머지는 type

- interface: props, API 요청·응답, 폼 값, 스토어 상태, 도메인 객체 (`IContrastReport`)
- type: 유니온, 리터럴, 템플릿 리터럴, 매핑·파생 타입 (`TCheckStatus`, `TPaletteSet`)
- 확장은 `interface ... extends`. 객체 모양에 `type X = { ... }`나 `&` 조합을 쓰지 않는다.

```ts
// ✅
interface IContrastReport { passed: boolean; checks: IContrastCheckResult[] }
type TStatus = 'success' | 'warning' | 'danger' | 'info' | 'neutral'
type TPalette = Record<TPaletteStep, IOklch>

// ❌
type TContrastReport = { passed: boolean; checks: IContrastCheckResult[] }
```

Zustand 스토어의 `create<IXState & IXActions>()`는 예외로 `&`를 쓴다([state.md](state.md) STATE-07).

검사: code-reviewer (자동화 후보: Biome `style/useConsistentTypeDefinitions`)

## TS-02. enum을 쓰지 않는다

값 목록은 `as const` 상수 + 파생 유니온이다(NAME-03).

```ts
// ✅
export const MODES = ['light', 'dark'] as const
export type TMode = (typeof MODES)[number]

// ❌
enum Mode { Light = 'light', Dark = 'dark' }
```

zod에는 같은 상수를 넘긴다: `z.enum(MODES)`.

검사: code-reviewer (자동화 후보: Biome `style/noEnum`)

## TS-03. 설정·조회 객체는 `satisfies`

키가 유니온 전체를 덮어야 하는 객체는 `as const satisfies Record<...>`로 쓴다. 항목이 빠지면 타입 오류가 나고, 값의 리터럴 타입은 유지된다.

```ts
// ✅ 상태가 하나 추가되면 여기서 컴파일이 깨진다
export const CHECK_STATUS_LABEL = {
  pass: '통과',
  adjusted: '보정',
  warn: '경고',
  fail: '실패',
} as const satisfies Record<TCheckStatus, string>

// ❌ 타입 주석은 리터럴을 잃고, 단언은 누락을 숨긴다
const CHECK_STATUS_LABEL: Record<string, string> = { pass: '통과' }
const RADIUS_REM = { none: '0rem' } as Record<TRadius, string>
```

검사: tsc, code-reviewer

## TS-04. `any` 대신 `unknown`과 좁히기

밖에서 들어온 값(요청 본문, `response.json()`, `JSON.parse`)은 `unknown`으로 받고 zod로 좁힌다.

```ts
// ✅
const body: unknown = await request.json()
const parsed = designSystemInputSchema.safeParse(body)

// ❌
const body: any = await request.json()
const input = body as TDesignSystemInput
```

검사: Biome `suspicious/noExplicitAny`(warn), code-reviewer

## TS-05. `as`는 경계에서만, 이유 주석과 함께

`as`는 타입 시스템이 표현하지 못하는 경계에서만 쓰고 바로 위에 이유를 적는다. `as const`는 이 규칙 대상이 아니다. `as unknown as`는 쓰지 않는다.

```tsx
// ✅ WEB-03: CSS 변수 주입. React CSSProperties에 사용자 정의 속성 타입이 없다
const previewStyle = { '--primary': tokens.primary } as CSSProperties

// ❌ 검증 없이 단언
const report = (await response.json()) as IContrastReport
```

검사: code-reviewer

## TS-06. non-null 단언 `!` 금지

테스트 파일에서만 허용한다. 앱·패키지 코드는 좁히기로 처리한다.

```ts
// ✅
const firstFailure = report.checks.find(check => check.status === 'fail')
if (!firstFailure) return null

// ❌
const firstFailure = report.checks.find(check => check.status === 'fail')!
```

검사: code-reviewer (자동화 후보: Biome `style/noNonNullAssertion`, 테스트 파일은 `overrides`로 끔)

## TS-07. `noUncheckedIndexedAccess` 다루기

배열 인덱스·인덱스 시그니처 접근은 `T | undefined`다. 상수 배열을 순회하고 `Record<유니온, T>`로 접근하면 `undefined`가 생기지 않는다.

```ts
// ✅ 키 유니온이 정해진 Record
const swatches = PALETTE_STEPS.map(step => palette[step])

// ❌ 인덱스 접근 뒤 단언
const base = Object.values(palette)[5]!
```

검사: tsc

## TS-08. 없음은 `?`, 비어 있음은 `null`

- 들어오지 않을 수 있는 필드: 선택 속성 `?` (`priceConvention?`, `INPUT`). `| undefined`를 직접 쓰지 않는다.
- "아직 고르지 않음"처럼 값이 비어 있는 상태: `apps/web`은 `Nullable<T>`(`@/lib/types`), 패키지는 `T | null`.

```ts
// ✅
interface IExportState { selectedPath: Nullable<string> }
// ❌
interface IExportState { selectedPath?: string | undefined }
```

검사: code-reviewer

## TS-09. 유니온 분기는 빠짐없이

유니온을 `switch`로 나누면 `default`에서 `never`로 막는다. 값만 고르는 분기는 TS-03의 조회 객체를 쓴다.

```ts
switch (check.status) {
  case 'pass':
  case 'adjusted':
    return 'ok'
  case 'warn':
  case 'fail':
    return 'attention'
  default: {
    const unreachable: never = check.status
    throw new Error(`알 수 없는 검사 결과: ${unreachable}`)
  }
}
```

검사: tsc (`noFallthroughCasesInSwitch`), code-reviewer

## TS-10. 타입만 쓰는 import는 `import type`

```ts
// ✅
import type { IContrastReport } from '@dsg/core'
// ❌
import { IContrastReport } from '@dsg/core'
```

검사: Biome `style/useImportType`(error), tsc `verbatimModuleSyntax`

## TS-11. 도메인 타입은 `@dsg/core`에서 가져온다

`INormalizedInput`, `IContrastReport`, `TTokenName` 같은 도메인 타입을 `apps/web`에서 다시 선언하지 않는다. 필요한 모양은 `Pick`·`Omit`·`z.infer`로 파생한다.
API 계약 타입(`IDesignSystemResponse`, `IErrorResponse`)은 `apps/web/src/lib/api/`에 한 번 두고 서버와 클라이언트가 함께 import한다.

검사: code-reviewer

## TS-12. 공개 함수는 반환 타입을 적는다

`@dsg/core`의 공개 함수와 `server/`의 서비스·저장소 함수는 반환 타입을 명시한다. 구현이 바뀌어도 계약이 조용히 바뀌지 않게 하려는 것이다. 파일 안에서만 쓰는 함수는 추론에 맡긴다.

```ts
// ✅
export const checkAndAdjust = (tokens: ITokenSet, pairs: readonly IContrastPair[] = CONTRAST_PAIRS): ICheckAndAdjustResult => {
```

검사: code-reviewer

## TS-13. 함수는 화살표 `const`로 선언한다

컴포넌트가 아닌 함수(유틸, 서비스, 저장소, 훅)는 `export const name = (...) => {}`로 쓴다. 기본값 매개변수는 마지막에 둔다.
예외: 컴포넌트([components.md](components.md) COMP-01)와 Next.js가 이름을 정한 export(`GET`, `POST`, `generateMetadata`)는 `function` 선언이다.

```ts
// ✅
export const formatOklch = (color: IOklch): string => { /* ... */ }
export async function GET(request: Request) { /* ... */ }

// ❌
export function formatOklch(color: IOklch): string { /* ... */ }
```

검사: Biome `style/useDefaultParameterLast`(error), code-reviewer
