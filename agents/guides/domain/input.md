# 입력 (INPUT)

생성기에 들어오는 값과 정규화 규칙. 구현 위치: `packages/core/src/input.ts` (zod 스키마 `designSystemInputSchema`, 함수 `normalizeInput`).

## INPUT-01. 브랜드 색

| 항목 | 규칙 |
|---|---|
| 필드 | `brandColor` (필수) |
| 허용 형식 | `#RGB`, `#RRGGBB` (대소문자 무관). 앞의 `#`는 필수 |
| 거부 | `#RGBA`, `#RRGGBBAA`(투명도), `rgb()`, `oklch()`, 색 이름(`red`), 공백 포함 값 |
| 정규화 | 소문자 6자리로 바꾼다. `#ABC` → `#aabbcc`, `#2563EB` → `#2563eb` |
| 오류 메시지 | `brandColor는 #RRGGBB 또는 #RGB 형식이어야 합니다` |

입력값 앞뒤 공백은 거부한다(조용히 자르지 않는다). 화면에서 붙여 넣을 때 자르는 것은 `WEB-01`의 몫이다.

## INPUT-02. 이름

| 항목 | 규칙 |
|---|---|
| 필드 | `name` (필수) |
| 형식 | `^[a-z][a-z0-9-]{1,31}$`. 소문자로 시작, 소문자·숫자·하이픈, 전체 2~32자 |
| 추가 거부 | 하이픈으로 끝나는 값, 하이픈 연속(`--`) |
| 쓰임 | 결과물 문서 제목, 레지스트리 항목 이름 접두사, CSS 주석 |
| 오류 메시지 | `name은 소문자로 시작하는 2~32자의 소문자·숫자·하이픈이어야 합니다` |

## INPUT-03. 도메인과 가격 표기 관례

| 필드 | 값 | 기본값 | 뜻 |
|---|---|---|---|
| `domain` | `'general'` \| `'finance'` | `'general'` | `finance`면 도메인 토큰(`SEM-02`)과 도메인 컴포넌트(`OUT-06`)를 만든다 |
| `priceConvention` | `'kr'` \| `'global'` | `'kr'` | 가격 상승/하락 색. `kr`: 상승 빨강·하락 파랑, `global`: 상승 초록·하락 빨강 |

- `domain`이 `general`일 때 `priceConvention`이 들어와도 오류로 보지 않는다. 다만 정규화 결과에서는 뺀다(`P-02`: 의미 없는 필드가 ID를 바꾸지 않게).
- `domain`이 `finance`이고 `priceConvention`이 없으면 `'kr'`로 채운다.

## INPUT-04. 모서리 둥글기

| 값 | `--radius` | 
|---|---|
| `'none'` | `0rem` |
| `'sm'` | `0.25rem` |
| `'md'` (기본값) | `0.5rem` |
| `'lg'` | `0.75rem` |

파생 값(`--radius-sm`, `--radius-md`, `--radius-lg`, `--radius-xl`)은 shadcn 관례대로 `--radius`에서 계산한다(`OUT-02`).

## 정규화 결과 타입

```ts
interface INormalizedInput {
  brandColor: string // '#rrggbb'
  name: string
  domain: TDomain
  priceConvention?: TPriceConvention // domain === 'finance'일 때만 존재
  radius: TRadius
}
```

- 모르는 필드는 거부한다(zod `strict`). 오타가 조용히 무시되는 것을 막는다.
- 정규화는 멱등이다: `normalizeInput(normalizeInput(x))`와 `normalizeInput(x)`는 같다.

## 테스트 기준
- 각 필드의 허용/거부 경계값 (2자·32자·33자 이름, `#abc`·`#abcd`, 대문자 hex)
- `general` + `priceConvention` 입력 → 정규화 결과에 `priceConvention` 없음
- 모르는 필드 → zod 오류
- 멱등성

## E2E 시나리오

작성 규칙: [e2e-generator.md](../../sensors/test-authoring/e2e-generator.md). 스펙 헤더 `covers:`에 아래 스펙 ID를 적는다.

| ID | 조건/행동 → 기대 결과 | 다루는 스펙 ID | 폴더 |
|---|---|---|---|
| `E2E-GEN-01` | 형식이 틀린 색(`#12345`)을 넣고 생성 → 색 필드 아래 `INPUT-01` 오류 문구, 요청이 나가지 않음 | INPUT-01, WEB-01 | `e2e/generator/` |
| `E2E-GEN-02` | 규칙에 안 맞는 이름(`My DS`)을 넣고 생성 → `INPUT-02` 오류 문구가 이름 입력의 설명으로 연결됨 | INPUT-02, WEB-01 | `e2e/generator/` |
| `E2E-GEN-03` | ` 2563eb `를 붙여 넣기 → 입력값이 `#2563eb`로 정리됨 | INPUT-01, WEB-01 | `e2e/generator/` |
| `E2E-GEN-04` | 도메인을 일반 → 금융으로 바꿈 → 가격 관례 선택지가 나타나고 기본값 한국이 선택됨. 다시 일반 → 선택지가 DOM에서 사라짐 | INPUT-03, WEB-01 | `e2e/generator/` |
