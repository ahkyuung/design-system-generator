# 대비 검증과 보정 (CON)

생성된 토큰 쌍의 대비를 재고, 기준 미달이면 밝기를 옮겨 통과시킨다. 구현 위치: `packages/core/src/color/contrast.ts`(계산), `packages/core/src/contrast-checks.ts`(검사 쌍, 보정, 리포트).

## CON-01. 대비 계산

- WCAG 2.x 상대 휘도와 대비비 공식을 쓴다. (APCA는 v0.1 범위 밖)
- 입력은 OKLCH 색. sRGB로 바꾼 뒤 계산한다.
- 대비비는 1~21. 흰색/검정 = 21, 같은 색 = 1.
- 검증: 알려진 색 쌍 3개 이상이 외부 계산기 값과 소수 둘째 자리까지 일치. 사용한 계산기 URL을 테스트 주석에 남긴다.

## CON-02. 검사 쌍

검사 쌍은 상수 배열로 정의한다. 모든 쌍을 light와 dark 각각에서 검사한다.

| 글자(앞) | 배경(뒤) | 기준 | 등급 | 조건 |
|---|---|---|---|---|
| `foreground` | `background` | 4.5 | error | |
| `card-foreground` | `card` | 4.5 | error | |
| `popover-foreground` | `popover` | 4.5 | error | |
| `primary-foreground` | `primary` | 4.5 | error | |
| `secondary-foreground` | `secondary` | 4.5 | error | |
| `muted-foreground` | `background` | 4.5 | error | |
| `muted-foreground` | `muted` | 4.5 | error | |
| `accent-foreground` | `accent` | 4.5 | error | |
| `destructive` | `background` | 4.5 | error | 글자색으로도 쓰이므로 |
| `destructive-foreground` | `destructive` | 4.5 | error | |
| `ring` | `background` | 3.0 | error | 글자가 아닌 요소 |
| `border` | `background` | 3.0 | **warn** | |
| `input` | `background` | 3.0 | **warn** | |
| `price-up` / `price-down` / `price-flat` | `background` | 4.5 | error | finance |
| `price-up` / `price-down` / `price-flat` | `card` | 4.5 | error | finance |
| `status-*-foreground` | `status-*` | 4.5 | error | finance, 상태 5종 |

## CON-03. 보정 규칙

error 등급 쌍이 미달이면 보정한다. warn 등급은 보정하지 않는다.

1. **어느 쪽을 옮기나**
   - 기본은 **글자 쪽**을 옮긴다.
   - 글자 토큰이 고정 글자색(white, N-950, 즉 `SEM-01`의 `fixedForeground`)이면 **배경 쪽**을 옮긴다. 예: `primary-foreground`가 white인데 미달이면 `primary`를 어둡게 한다.
2. **어느 방향으로**: 상대 색에서 멀어지는 방향. 상대가 밝으면(L ≥ 0.5) 어둡게, 어두우면 밝게.
3. **얼마나**: L을 0.01씩 옮긴다. 옮길 때마다 `PAL-04`로 sRGB 범위를 다시 맞춘다(H 유지, C만 줄임).
4. **한계**: 원래 값에서 L 차이가 0.40을 넘거나 L이 0 또는 1에 닿으면 멈추고 그 쌍을 `fail`로 남긴다.
5. **연쇄**: 한 토큰을 옮기면 그 토큰이 들어간 다른 쌍의 결과가 바뀔 수 있다. 보정이 끝나면 전체 쌍을 다시 검사한다. 이 과정을 최대 3회 반복하고, 그래도 미달인 쌍은 `fail`이다.
6. `primary`는 입력 색 그대로가 원칙이지만, 보정으로 옮겨질 수 있다. 이 경우 리포트에 반드시 남는다(`P-03`).

## CON-04. 등급

| 결과 | 뜻 |
|---|---|
| `pass` | 처음부터 기준 이상 |
| `adjusted` | 보정 후 기준 이상 |
| `warn` | warn 등급 쌍이 기준 미달 (보정하지 않음) |
| `fail` | error 등급 쌍이 보정 후에도 미달 |

`passed`는 `fail`이 하나도 없을 때만 `true`다. `warn`은 `passed`에 영향을 주지 않는다.

판정은 **결과물에 쓰는 값**으로 한다. 토큰은 만들 때 이미 결과물 격자 값이고(`PAL-01` 양자화), 보정 후보도 양자화한 뒤 범위를 맞추고 판정한다. 그래서 `theme.css` 값을 다시 읽어 잰 대비가 `pass`·`adjusted`이면 기준 이상, `warn`·`fail`이면 기준 미만이다.

## CON-05. 리포트 형식

```ts
interface IContrastCheckResult {
  foreground: TTokenName
  background: TTokenName
  mode: 'light' | 'dark'
  required: number      // 4.5 | 3.0
  ratio: number         // 보정 후 최종값, 소수 셋째 자리부터 버림 (아래 표기 규칙)
  status: 'pass' | 'adjusted' | 'warn' | 'fail'
  adjusted: boolean
  adjustedToken?: TTokenName   // adjusted일 때 필수
  from?: string                // formatOklch, adjusted일 때 필수
  to?: string                  // formatOklch, adjusted일 때 필수
  initialRatio?: number        // adjusted 또는 fail일 때, ratio와 같은 표기 규칙
}

interface IContrastReport {
  passed: boolean
  checks: IContrastCheckResult[] // CON-02 표 순서 → mode(light, dark) 순서로 고정
}
```

**대비 표기 규칙**: `ratio`·`initialRatio`는 소수 둘째 자리까지 쓰고 셋째 자리부터 **버린다**(`roundRatio`). 반올림하면 4.497 미달이 `4.5`로 보여 `fail`과 모순된다. 버리면 표시 값은 실제 값 이하이고, 기준(4.5, 3.0)이 소수 둘째 자리 안이므로 `표시 값 ≥ 기준`과 `pass·adjusted`가 항상 일치한다. 판정은 표시 값이 아니라 실제 값으로 한다.

## CON-06. 함수와 테스트 가능성

```ts
checkAndAdjust(tokens: ITokenSet, pairs?: readonly IContrastPair[]): { tokens: ITokenSet; report: IContrastReport }
```

- `pairs`는 기본값이 `CONTRAST_PAIRS` 상수다. 테스트에서 보정이 불가능한 쌍을 주입해 `fail`과 `passed: false`를 확인할 수 있어야 한다.
- 입력 `tokens`를 바꾸지 않고 새 객체를 반환한다.

## 테스트 기준
- 흰색/검정 21, 같은 색 1
- 외부 계산기 값과 일치하는 쌍 3개 이상
- `#facc15` → `primary-foreground/primary` 통과
- 보정이 일어난 결과에 `adjusted`, `from`, `to`, `adjustedToken`이 채워짐
- `border/background` 미달 → `warn`, `passed`는 그대로
- 보정 불가능 쌍 주입 → `fail`, `passed: false`
- 같은 입력 두 번 → 리포트 완전히 동일 (`P-01`)
- 결과물(`theme.css`) 값을 다시 읽어 잰 대비가 리포트 상태와 일치하고, 결과물 색이 모두 sRGB 범위 안 (17 간격 격자 브랜드색 4096개 × finance kr·global)
- 실패한 대비 4.497 → 표시 `4.49`

## E2E 시나리오

작성 규칙: [e2e-report.md](../../sensors/test-authoring/e2e-report.md). 스펙 헤더 `covers:`에 아래 스펙 ID를 적는다.

| ID | 조건/행동 → 기대 결과 | 다루는 스펙 ID | 폴더 |
|---|---|---|---|
| `E2E-RPT-01` | 결과 화면 → 리포트 행 수가 API 응답 검사 수와 같고 요약 문구 숫자가 일치 | CON-05, WEB-05 | `e2e/report/` |
| `E2E-RPT-02` | 결과 화면 → 행 순서가 실패 → 경고 → 보정 → 통과 | WEB-05 | `e2e/report/` |
| `E2E-RPT-03` | 보정이 일어나는 입력 → 보정 행에 `from → to`가 API 응답 값으로 표시 | CON-03, CON-05, WEB-05 | `e2e/report/` |
| `E2E-RPT-04` | 결과 칸 → 모든 행에 결과 글자가 있음(색·아이콘만으로 표시하지 않음) | P-03, WEB-05 | `e2e/report/` |
