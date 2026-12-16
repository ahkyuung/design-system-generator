# 팔레트 (PAL)

브랜드 색과 고정 색상각으로 OKLCH 팔레트를 만든다. 구현 위치: `packages/core/src/color/`(변환), `packages/core/src/palette.ts`.

## PAL-01. 색 공간과 변환

- 내부 계산은 **OKLCH**로 한다. 밝기(L)를 사람이 느끼는 밝기에 가깝게 고르게 나눌 수 있어서다.
- 필요한 변환: hex ↔ sRGB(0~1) ↔ 선형 sRGB ↔ OKLab ↔ OKLCH
- 변환식은 Björn Ottosson의 OKLab 정의를 따르고 출처 URL을 주석으로 남긴다. 라이브러리 도입은 `agents/sensors/environment/` 의존성 절차를 거친다(계획서 T2 지시: 직접 구현이 가능하면 직접 구현).
- 왕복 정확도: hex → OKLCH → hex 결과가 원래 값과 채널당 1 이하 차이(0~255 기준). 테스트 색 10개 이상.

### 출력 형식 `formatOklch`
`oklch(L C H)` 문자열. L은 0~1 소수 셋째 자리까지, C는 소수 셋째 자리까지, H는 소수 첫째 자리까지 반올림하고 끝의 0은 쓰지 않는다(`0.970` → `0.97`). 반올림한 C가 0이면 H는 `0`으로 쓴다.

예: `oklch(0.546 0.215 262.9)`, `oklch(0.985 0 0)`

### 결과물 값으로 맞추기 (양자화)

결과물에 쓰이는 값과 판정·리포트에 쓰는 값이 달라지지 않도록, 색은 **만들 때 결과물 격자 위의 값으로 맞춘다**(`quantizeOklch`: `formatOklch`와 같은 자릿수·규칙으로 반올림한 숫자).
- 맞추는 곳은 셋이다: 팔레트 단계(`createPalette`), `primary`로 쓰는 입력 색(`createTokens`), 대비 보정 후보(`CON-03`). 이 밖의 계산 중에는 반올림하지 않는다.
- 맞춘 값은 `PAL-04` 범위 안이어야 한다. 반올림이 C를 올려 범위를 넘기면 L·H는 두고 C를 격자 한 칸(0.001)씩 내려 다시 확인한다(`quantizeOklchInSrgbGamut`). 그래서 sRGB 가장자리의 입력 색(예: `#ff0000` → `oklch(0.628 0.257 29.2)`)은 `primary`의 C가 반올림 값보다 0.001 작을 수 있다.
- 결과: 리포트의 대비, `theme.css`, 레지스트리 `cssVars`, 팔레트 표의 OKLCH와 hex, DESIGN.md가 모두 같은 값에서 나온다(`P-03`). `formatOklch(quantizeOklch(x)) === formatOklch(x)`이고 `quantizeOklch`는 멱등이다.

## PAL-02. 밝기 단계

모든 팔레트는 단계 11개를 가진다. 단계별 L은 고정이다.

| 단계 | 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 950 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| L | 0.970 | 0.935 | 0.875 | 0.795 | 0.705 | 0.620 | 0.540 | 0.460 | 0.380 | 0.300 | 0.220 |

## PAL-03. 채도 곡선

단계별 채도 = 기준 채도 × 계수. 중간 단계가 가장 진하고 양 끝으로 갈수록 옅다.

| 단계 | 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 950 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 계수 | 0.12 | 0.22 | 0.40 | 0.62 | 0.85 | 1.00 | 1.00 | 0.90 | 0.75 | 0.60 | 0.45 |

| 팔레트 | 색상각(H) | 기준 채도 |
|---|---|---|
| `brand` | 입력 색의 H | 입력 색의 C |
| `neutral` | 입력 색의 H | 0.012 고정 (브랜드 색이 살짝 도는 회색) |
| 도메인 팔레트 | `SEM-02` 고정값 | 0.20 고정 |

`neutral`은 계수를 적용하지 않고 모든 단계에서 0.012다.

## PAL-04. sRGB 범위 맞추기

OKLCH 조합 중에는 모니터(sRGB)로 표현할 수 없는 색이 있다. 단계 색이 sRGB 밖이면:
- L과 H는 그대로 두고 **C만 줄인다**. 이분 탐색으로 범위 안에 들어오는 가장 큰 C를 찾는다(허용 오차 0.0005).
- 판정은 선형 sRGB 각 채널이 `[-0.0001, 1.0001]` 안인지로 한다.
- 모든 출력 색은 sRGB 범위 안이어야 한다. 판정 대상은 내부 값이 아니라 **결과물에 쓴 문자열을 다시 읽은 값**이다(테스트로 전체 단계 검사, PAL-01 양자화).

## PAL-05. 무채색 입력

입력 색의 C가 0.02 미만이면 무채색으로 본다(예: `#808080`, `#000000`, `#ffffff`).
- `brand`와 `neutral` 팔레트 모두 C = 0, H = 0으로 만든다.
- 색상각은 의미가 없으므로 계산에 쓰지 않는다(입력에 따라 흔들리는 H 값이 결과에 섞이는 것을 막는다).
- `primary`는 여전히 입력 색 그대로다(`SEM-01`).

## API

```ts
createPalette(hue: number, chroma: number, options?: { flatChroma?: boolean }): TPalette
createPalettes(input: INormalizedInput): TPaletteSet
// TPalette = Record<TPaletteStep, IOklch>
// TPaletteSet = { brand, neutral } + finance일 때 { red, amber, green, blue }
```

## 테스트 기준
- 단계별 L이 PAL-02 표와 일치
- 모든 단계를 결과물 문자열로 쓴 값이 sRGB 범위 안 (대표 입력 + 채도가 매우 높은 입력 `#00ff00`, `#ff00ff`, 반올림으로 C가 오르던 finance red-100)
- `formatOklch(quantizeOklch(x)) === formatOklch(x)`, `quantizeOklch` 멱등, 팔레트 표의 hex가 같은 줄 OKLCH 문자열에서 나옴
- `#808080` → 두 팔레트 모두 C = 0
- 왕복 정확도 테스트 색 10개

## E2E 시나리오

작성 규칙: [e2e-preview.md](../../sensors/test-authoring/e2e-preview.md). 스펙 헤더 `covers:`에 아래 스펙 ID를 적는다.

| ID | 조건/행동 → 기대 결과 | 다루는 스펙 ID | 폴더 |
|---|---|---|---|
| `E2E-PRV-04` | 결과 화면의 팔레트 → 팔레트마다 견본 11개, 견본마다 단계 이름·oklch·hex 글자 | PAL-02, WEB-04 | `e2e/preview/` |
| `E2E-PRV-05` | 무채색 입력(`#808080`) 결과 → 브랜드 팔레트 견본의 oklch 글자가 모두 채도 0 | PAL-05, WEB-04 | `e2e/preview/` |
