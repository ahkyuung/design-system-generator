# 토큰 (SEM)

팔레트 단계를 용도 이름(의미 토큰)에 연결한다. 구현 위치: `packages/core/src/tokens.ts` (`TTokenName` 유니온, `createTokens(palettes, input)`).

표기: `B` = brand, `N` = neutral, `R` = red, `A` = amber, `G` = green, `U` = blue. `B-600`은 brand 팔레트 600 단계다.
`white` = `oklch(1 0 0)`.

## SEM-01. 기본 의미 토큰

shadcn 기본 토큰 이름과 같다. 모든 토큰이 light와 dark 양쪽에 있어야 한다. 하나라도 빠지면 **타입 오류**가 나도록 `Record<TCoreTokenName, IOklch>`로 정의한다.

| 토큰 | light | dark |
|---|---|---|
| `background` | white | N-950 |
| `foreground` | N-950 | N-50 |
| `card` | white | N-900 |
| `card-foreground` | N-950 | N-50 |
| `popover` | white | N-900 |
| `popover-foreground` | N-950 | N-50 |
| `primary` | **입력 색 그대로** | **입력 색 그대로** |
| `primary-foreground` | white와 N-950 중 `primary`와 대비가 높은 쪽 | 같은 규칙 |
| `secondary` | N-100 | N-800 |
| `secondary-foreground` | N-900 | N-50 |
| `muted` | N-100 | N-800 |
| `muted-foreground` | N-600 | N-400 |
| `accent` | B-50 | B-900 |
| `accent-foreground` | B-900 | B-50 |
| `destructive` | R-600 | R-500 |
| `destructive-foreground` | white | N-950 |
| `border` | N-200 | N-800 |
| `input` | N-200 | N-800 |
| `ring` | B-500 | B-400 |

- `primary`를 팔레트 단계가 아니라 입력 색으로 두는 이유: 브랜드 색이 화면에서 그대로 보여야 한다. 대비 문제는 `primary-foreground` 선택과 `CON-03` 보정으로 해결한다.
  - "그대로"는 결과물에 쓰는 값으로 맞춘 입력 색이다(`PAL-01` 양자화). `primary-foreground` 선택과 대비 판정도 이 값으로 한다. 반올림이 sRGB 범위를 넘기면 C가 0.001 내려갈 수 있다(`PAL-04`).
- `primary-foreground`가 white인지 N-950인지는 "고정 글자색"으로 표시해 둔다. `CON-03`이 이 정보를 쓴다.
- `destructive-foreground`도 light는 white, dark는 N-950으로 고정이므로 고정 글자색이다. `fixedForeground`에는 이 둘이 들어간다. `primary-foreground` 후보 둘의 대비가 같으면 white를 고른다.
  - dark를 N-950으로 둔 이유: white와 dark `background`(N-950) 사이 대비가 약 17.3(< 4.5 × 4.5)이라, white 글자일 때 `destructive-foreground/destructive`와 `destructive/background`가 동시에 4.5를 넘을 수 없었다(`CON-02`, `CON-03`).
- `general` 도메인에서도 `destructive`는 필요하므로, red 팔레트는 도메인과 관계없이 내부에서 만든다(결과물에는 토큰만 나간다).

## SEM-02. 금융 도메인 토큰 (`domain: 'finance'`일 때만)

### 도메인 팔레트 색상각

| 팔레트 | H |
|---|---|
| red (`R`) | 25 |
| amber (`A`) | 75 |
| green (`G`) | 150 |
| blue (`U`) | 255 |

### 가격 토큰 (글자색)

| 토큰 | `kr` light / dark | `global` light / dark |
|---|---|---|
| `price-up` | R-600 / R-400 | G-600 / G-400 |
| `price-down` | U-600 / U-400 | R-600 / R-400 |
| `price-flat` | N-600 / N-400 | N-600 / N-400 |

### 상태 토큰 (배지 배경 + 글자)

| 토큰 | light | dark |
|---|---|---|
| `status-success` / `status-success-foreground` | G-100 / G-800 | G-900 / G-100 |
| `status-warning` / `status-warning-foreground` | A-100 / A-800 | A-900 / A-100 |
| `status-danger` / `status-danger-foreground` | R-100 / R-800 | R-900 / R-100 |
| `status-info` / `status-info-foreground` | U-100 / U-800 | U-900 / U-100 |
| `status-neutral` / `status-neutral-foreground` | N-100 / N-700 | N-800 / N-200 |

- 상태 토큰은 가격 관례(`kr`/`global`)에 영향을 받지 않는다. "성공=초록, 위험=빨강"은 관례와 무관한 의미이기 때문이다.
- 결과물의 `AGENTS.md`에 "가격 증감에는 `status-*`가 아니라 `price-*`를 쓴다"를 명시한다(`OUT-03`).

## SEM-03. 둥글기

`INPUT-04` 값을 `--radius`로 내보낸다. 토큰 객체에는 색 토큰과 따로 `radius: string`으로 둔다.

## 타입

```ts
type TCoreTokenName = 'background' | 'foreground' | ... | 'ring'          // SEM-01 전부
type TFinanceTokenName = 'price-up' | 'price-down' | 'price-flat' | `status-${TStatus}` | `status-${TStatus}-foreground`
type TTokenName = TCoreTokenName | TFinanceTokenName

interface ITokenSet {
  light: Record<TCoreTokenName, IOklch> & Partial<Record<TFinanceTokenName, IOklch>>
  dark: Record<TCoreTokenName, IOklch> & Partial<Record<TFinanceTokenName, IOklch>>
  radius: string
  fixedForeground: ReadonlySet<TTokenName> // CON-03용: 고정 글자색으로 정해진 토큰
}
```

finance일 때 도메인 토큰이 빠지지 않았는지는 타입이 아니라 테스트로 확인한다(입력에 따라 존재 여부가 달라지므로).

## 테스트 기준
- light/dark 양쪽에 `SEM-01` 토큰 전부 존재 (타입 + 테스트)
- finance일 때 `SEM-02` 토큰 전부 존재, general일 때 하나도 없음
- `kr` ↔ `global` 전환 시 `price-up`/`price-down` 색이 바뀜, `status-*`는 그대로
- `#facc15`(노랑) → `primary-foreground`가 N-950, `#2563eb`(파랑) → white
- `radius` 4가지 매핑

## E2E 시나리오

작성 규칙: [e2e-preview.md](../../sensors/test-authoring/e2e-preview.md). 스펙 헤더 `covers:`에 아래 스펙 ID를 적는다.

| ID | 조건/행동 → 기대 결과 | 다루는 스펙 ID | 폴더 |
|---|---|---|---|
| `E2E-PRV-01` | 결과 화면 → 라이트/다크 미리보기 래퍼의 CSS 변수가 API 응답 토큰과 같고, 미리보기 밖으로 새지 않음 | SEM-01, WEB-03 | `e2e/preview/` |
| `E2E-PRV-02` | 금융 결과 → 상태 배지 5종과 가격 표시 3종이 보이고 부호 글자·스크린리더 설명이 있음. 일반 결과 → 둘 다 없음 | SEM-02, OUT-06, WEB-03 | `e2e/preview/` |
| `E2E-PRV-03` | 같은 색으로 한국·글로벌 관례 각각 생성 → 양수 가격 표시 색이 서로 다르고 각 API 응답의 `price-up`과 같음 | SEM-02, INPUT-03 | `e2e/preview/` |
