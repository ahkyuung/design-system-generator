# 이름 규칙 (NAME)

식별자 이름을 정한다. 파일·폴더 이름은 [files.md](files.md), 타입을 interface로 쓸지 type으로 쓸지는 [typescript.md](typescript.md)에 있다.
다른 가이드는 이름을 다시 정하지 않고 이 파일의 ID를 가리킨다.

## NAME-01. 대소문자

| 대상 | 형식 | 예 |
|---|---|---|
| 변수, 함수, 객체 속성 | camelCase | `brandColor`, `createPalette`, `baseUrl` |
| 컴포넌트, interface, type | PascalCase (+ NAME-02 접두사) | `ContrastReportTable`, `IContrastCheckResult` |
| 모듈 최상위의 바뀌지 않는 값 | UPPER_SNAKE | `PALETTE_STEPS`, `CONTRAST_PAIRS` |
| 제네릭 매개변수 | `T` 한 글자, 둘 이상이면 `TInput`·`TOutput` | `function pick<T>(...)` |

- UPPER_SNAKE는 **모듈 최상위의 고정 값**에만 쓴다. 함수 안의 `const`는 camelCase다.
- 약어도 단어로 취급한다: `baseUrl`, `themeCss`, `designRulesJson`, `formatOklch` (❌ `baseURL`, `themeCSS`).

검사: code-reviewer

## NAME-02. interface는 `I`, type은 `T` 접두사

```ts
// ✅
interface IPriceTextProps { value: number; showSign?: boolean }
type TCheckStatus = 'pass' | 'adjusted' | 'warn' | 'fail'

// ❌ 접두사 없음, 밑줄 접두사
interface PriceTextProps { value: number }
type I_Mode = 'light' | 'dark'
```

이름 뒤쪽은 역할로 정한다.

| 역할 | 이름 |
|---|---|
| 컴포넌트 props | `I<컴포넌트>Props` — `IStatusBadgeProps` |
| 폼 값 | `I<폼>FormValues` — `IGeneratorFormValues` |
| API 응답·오류 | `I<리소스>Response` — `IDesignSystemResponse`, `IErrorResponse` (`API-01`, `API-07`) |
| 스토어 | `I<기능>State`, `I<기능>Actions` — `IExportState` |
| zod 스키마에서 파생 | `T<이름>Input` — `TDesignSystemInput` |

검사: code-reviewer (자동화 후보: Biome `style/useNamingConvention`)

## NAME-03. 상수와 파생 유니온

값 목록은 UPPER_SNAKE 상수로 두고, 타입은 상수에서 파생한다. 같은 목록을 타입과 값으로 두 번 쓰지 않는다.

```ts
// ✅
export const PALETTE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const
export type TPaletteStep = (typeof PALETTE_STEPS)[number]

// ❌ 값과 타입이 따로 놀다가 어긋난다
type TPaletteStep = 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 950
const steps = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900]
```

- 매직 넘버에는 이름을 붙인다: `ACHROMATIC_CHROMA_THRESHOLD = 0.02` (`PAL-05`), `MAX_BODY_BYTES = 2048` (`API-09`).

검사: Biome `style/useAsConstAssertion`(error), code-reviewer

## NAME-04. 불리언은 `is` / `has` / `can` / `should`

```ts
// ✅
const isFinance = input.domain === 'finance'
const hasFailedCheck = report.checks.some(check => check.status === 'fail')

// ❌
const finance = input.domain === 'finance'
const failed = report.checks.some(check => check.status === 'fail')
```

- HTML·shadcn이 이미 정한 속성 이름은 그대로 둔다: `disabled`, `checked`, `open`.
- 도메인 문서가 정한 필드 이름도 그대로 둔다: `passed`, `adjusted` (`CON-05`).

검사: code-reviewer

## NAME-05. 핸들러는 `handle`, props 콜백은 `on`

- 컴포넌트 안의 핸들러: `handle<대상><사건>` — `handleCopyClick`, `handleDomainChange`
- props로 받는 콜백: `on<사건>` — `onCopy`, `onModeChange`
- 연결은 `onX={handleX}` 모양이 된다.

```tsx
// ✅
<FileTabs files={files} onSelect={handleFileSelect} />

// ❌ props 이름에 handle, 핸들러 이름에 on
<FileTabs files={files} handleSelect={onFileSelect} />
```

검사: code-reviewer

## NAME-06. 함수 이름은 동사로 시작하고, 동사마다 뜻이 정해져 있다

| 동사 | 뜻 | 예 |
|---|---|---|
| `create` | 새 값을 만든다 | `createPalette`, `createTokens` |
| `normalize` / `parse` | 입력을 정해진 모양으로 바꾼다 | `normalizeInput` |
| `to` | 한 형식을 다른 형식으로 옮긴다 | `toRegistryItems`, `toErrorResponse` |
| `format` | 사람이 읽는 문자열을 만든다 | `formatOklch` |
| `check` | 규칙을 판정해 결과를 돌려준다 | `checkAndAdjust` |
| `is` / `has` | 불리언을 돌려준다 | `isInSrgbGamut` |
| `find` / `save` | 저장소 읽기·쓰기 (`server/repositories`) | `findDesignSystem`, `saveDesignSystem` |
| `get` / `post` | 클라이언트 HTTP 요청 함수 | `postDesignSystem` |

도메인 문서가 함수 이름을 정했으면 그 이름을 쓴다(`generate`, `createDesignSystemId`).

검사: code-reviewer

## NAME-07. 훅·스토어·쿼리·스키마 이름

| 대상 | 이름 | 예 |
|---|---|---|
| 훅 | `use<무엇>` | `useCopyToClipboard` |
| Zustand 스토어 | `use<기능>Store` | `useExportStore` |
| 초기 상태 상수 | `INITIAL_<기능>_STATE` | `INITIAL_EXPORT_STATE` |
| 조회 쿼리 훅 | `useRead<리소스>` | `useReadDesignSystem` |
| 변경 훅 | `useCreate` / `useUpdate` / `useDelete<리소스>` | `useCreateDesignSystem` |
| 쿼리 키 팩토리 | `<리소스>Keys` | `designSystemKeys` |
| zod 스키마 | `<이름>Schema` (camelCase) | `designSystemInputSchema` |

❌ `useGetDesignSystem`, `useFetchX`, `usePostX`, `DesignSystemSchema`, `initialState`

검사: code-reviewer

## NAME-08. 용어집의 단어를 쓴다

[domain/README.md](../domain/README.md#용어)의 용어를 코드에서도 그대로 쓴다. 같은 것을 다른 이름으로 부르지 않는다.

| 용어 | ✅ | ❌ |
|---|---|---|
| 팔레트 단계 | `step` | `shade`, `level`, `tone` |
| 모드 | `mode` (`'light' \| 'dark'`) | `theme`, `scheme` |
| 검사 쌍 | `pair` | `combo`, `couple` |
| 보정 | `adjust` | `fix`, `correct` |

검사: code-reviewer

## NAME-09. 테스트 ID

`data-testid`는 kebab-case, 영역-대상 순서다(`preview-light`, `palette-brand-500`). 규칙 본문은 [e2e-common.md](../../sensors/test-authoring/e2e-common.md) §4.

검사: code-reviewer, `yarn e2e:lint`
