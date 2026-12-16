# acme-bank 디자인 시스템

이 디자인 시스템의 설명서다. 생성: design-system-generator 1.0.0. 에이전트용 규칙은 `AGENTS.md`, 테마는 `src/styles/theme.css`에 있다.

## 설치

결과물을 프로젝트에 넣는 방법은 두 가지다. 어느 쪽이든 Tailwind v4와 shadcn을 쓰는 프로젝트(`@/` 별칭, `src/` 폴더)를 가정한다.

### shadcn 레지스트리로 설치

생성기 결과 화면에 항목마다 설치 명령(`npx shadcn@latest add <항목 주소>`)이 있다. 주소는 생성한 곳에 따라 달라서 이 문서에는 적지 않는다.

- 파일은 이 결과물과 같은 경로(프로젝트 루트 기준)로 들어간다.
- `theme` 항목은 `src/styles/theme.css` 파일과 같은 값을 `cssVars`(light·dark·theme)로도 담고 있다. shadcn 레지스트리 항목 스키마는 `cssVars`를 프로젝트의 CSS 변수에 합쳐지는 값으로 설명한다.
- `status-badge`, `price-text` 항목은 `utils`(`cn`)와 `theme` 항목을 `registryDependencies`로 적어 둔다. `status-badge`는 `class-variance-authority`를 `dependencies`로도 적어 둔다.

설치한 뒤 전역 CSS에 생성 토큰 값(예: `--primary`)이 들어갔는지 확인한다. 들어가지 않았으면 아래 2·3단계대로 `theme.css`를 연결한다.

### 파일을 직접 복사해 설치

1. 결과물 파일을 경로 그대로 프로젝트 루트에 복사한다(예: `src/styles/theme.css`).
2. 전역 CSS에서 `@import "tailwindcss";` 다음 줄에 `theme.css`를 불러온다. 경로는 전역 CSS 파일에서 `src/styles/theme.css`까지의 상대 경로라 전역 CSS 위치에 따라 다르다. Next.js 기본 위치인 `src/app/globals.css`이면 다음과 같다.

   ```css
   @import "tailwindcss";
   @import "../styles/theme.css";
   ```
3. 전역 CSS에 shadcn 기본 `@custom-variant dark`, `:root`, `.dark`, `@theme inline` 블록이 있으면 지운다. `theme.css`가 같은 블록을 생성 토큰으로 준다. 남겨 두면 뒤에 오는 기본 `:root`·`.dark` 값이 생성 토큰을 덮어쓴다. `@layer base`는 그대로 둔다. 생성 토큰에 없는 기본 변수(`chart-*`, `sidebar-*` 등)를 쓰는 컴포넌트가 있으면 그 변수만 남긴다.
4. `StatusBadge`는 `@/lib/utils`의 `cn`과 `class-variance-authority`를, `PriceText`는 `cn`을 쓴다. shadcn으로 초기화한 프로젝트에는 둘 다 있다. 없으면 먼저 준비한다.
5. `node scripts/check-design-rules.mjs`를 실행해 error 0을 확인한다.

## 입력값

| 항목 | 값 |
|---|---|
| 이름 | `acme-bank` |
| 브랜드 색 | `#2563eb` |
| 도메인 | `finance` |
| 가격 표기 관례 | `kr` (상승은 빨강, 하락은 파랑) |
| 둥글기 | `md` (`--radius: 0.5rem`) |

## 팔레트

토큰이 가리키는 원본 색이다. `theme.css`에는 내보내지 않으므로 화면 코드에서 직접 쓰지 않는다.

### brand

| 단계 | OKLCH | hex |
|---|---|---|
| 50 | `oklch(0.97 0.014 262.9)` | `#f0f5ff` |
| 100 | `oklch(0.935 0.031 262.9)` | `#dfeaff` |
| 200 | `oklch(0.875 0.061 262.9)` | `#c1d7ff` |
| 300 | `oklch(0.795 0.103 262.9)` | `#99bcff` |
| 400 | `oklch(0.705 0.154 262.9)` | `#6c9dff` |
| 500 | `oklch(0.62 0.204 262.9)` | `#3f7dff` |
| 600 | `oklch(0.54 0.215 262.9)` | `#2361e9` |
| 700 | `oklch(0.46 0.194 262.9)` | `#154bc2` |
| 800 | `oklch(0.38 0.161 262.9)` | `#0d3896` |
| 900 | `oklch(0.3 0.129 262.9)` | `#06266d` |
| 950 | `oklch(0.22 0.097 262.9)` | `#021546` |

### neutral

| 단계 | OKLCH | hex |
|---|---|---|
| 50 | `oklch(0.97 0.012 262.9)` | `#f1f5fe` |
| 100 | `oklch(0.935 0.012 262.9)` | `#e5eaf2` |
| 200 | `oklch(0.875 0.012 262.9)` | `#d2d6de` |
| 300 | `oklch(0.795 0.012 262.9)` | `#b8bcc4` |
| 400 | `oklch(0.705 0.012 262.9)` | `#9ca0a8` |
| 500 | `oklch(0.62 0.012 262.9)` | `#82868e` |
| 600 | `oklch(0.54 0.012 262.9)` | `#6b6f76` |
| 700 | `oklch(0.46 0.012 262.9)` | `#54585f` |
| 800 | `oklch(0.38 0.012 262.9)` | `#3f4249` |
| 900 | `oklch(0.3 0.012 262.9)` | `#2b2e34` |
| 950 | `oklch(0.22 0.012 262.9)` | `#181b20` |

### red

| 단계 | OKLCH | hex |
|---|---|---|
| 50 | `oklch(0.97 0.015 25)` | `#fff2f0` |
| 100 | `oklch(0.935 0.033 25)` | `#ffe2df` |
| 200 | `oklch(0.875 0.066 25)` | `#ffc6c0` |
| 300 | `oklch(0.795 0.118 25)` | `#ff9e96` |
| 400 | `oklch(0.705 0.17 25)` | `#f86e68` |
| 500 | `oklch(0.62 0.2 25)` | `#e64343` |
| 600 | `oklch(0.54 0.2 25)` | `#c9222b` |
| 700 | `oklch(0.46 0.18 25)` | `#a50d1c` |
| 800 | `oklch(0.38 0.15 25)` | `#800613` |
| 900 | `oklch(0.3 0.12 25)` | `#5c0109` |
| 950 | `oklch(0.22 0.09 25)` | `#3a0003` |

### amber

| 단계 | OKLCH | hex |
|---|---|---|
| 50 | `oklch(0.97 0.024 75)` | `#fff3e4` |
| 100 | `oklch(0.935 0.044 75)` | `#fbe6ca` |
| 200 | `oklch(0.875 0.08 75)` | `#f5cf9b` |
| 300 | `oklch(0.795 0.124 75)` | `#ebb059` |
| 400 | `oklch(0.705 0.149 75)` | `#d59000` |
| 500 | `oklch(0.62 0.131 75)` | `#b37900` |
| 600 | `oklch(0.54 0.114 75)` | `#956301` |
| 700 | `oklch(0.46 0.097 75)` | `#774f00` |
| 800 | `oklch(0.38 0.08 75)` | `#5b3b00` |
| 900 | `oklch(0.3 0.063 75)` | `#402800` |
| 950 | `oklch(0.22 0.047 75)` | `#271700` |

### green

| 단계 | OKLCH | hex |
|---|---|---|
| 50 | `oklch(0.97 0.024 150)` | `#eafaed` |
| 100 | `oklch(0.935 0.044 150)` | `#d6f2da` |
| 200 | `oklch(0.875 0.08 150)` | `#b1e5ba` |
| 300 | `oklch(0.795 0.124 150)` | `#7ed391` |
| 400 | `oklch(0.705 0.17 150)` | `#39bc63` |
| 500 | `oklch(0.62 0.171 150)` | `#00a149` |
| 600 | `oklch(0.54 0.148 150)` | `#01853c` |
| 700 | `oklch(0.46 0.127 150)` | `#006b2e` |
| 800 | `oklch(0.38 0.105 150)` | `#005121` |
| 900 | `oklch(0.3 0.082 150)` | `#003915` |
| 950 | `oklch(0.22 0.061 150)` | `#00220a` |

### blue

| 단계 | OKLCH | hex |
|---|---|---|
| 50 | `oklch(0.97 0.014 255)` | `#eff6ff` |
| 100 | `oklch(0.935 0.031 255)` | `#dcebff` |
| 200 | `oklch(0.875 0.062 255)` | `#bbd9ff` |
| 300 | `oklch(0.795 0.105 255)` | `#8ebfff` |
| 400 | `oklch(0.705 0.157 255)` | `#56a2ff` |
| 500 | `oklch(0.62 0.2 255)` | `#0c84fa` |
| 600 | `oklch(0.54 0.178 255)` | `#006cd2` |
| 700 | `oklch(0.46 0.152 255)` | `#0056aa` |
| 800 | `oklch(0.38 0.125 255)` | `#004183` |
| 900 | `oklch(0.3 0.099 255)` | `#002d5e` |
| 950 | `oklch(0.22 0.073 255)` | `#001a3b` |

## 토큰

출처의 `(보정됨)`은 대비 기준을 맞추려고 팔레트 단계에서 밝기를 옮긴 값이라는 뜻이다.

| 토큰 | light | light 출처 | dark | dark 출처 |
|---|---|---|---|---|
| `background` | `oklch(1 0 0)` | white | `oklch(0.22 0.012 262.9)` | neutral-950 |
| `foreground` | `oklch(0.22 0.012 262.9)` | neutral-950 | `oklch(0.97 0.012 262.9)` | neutral-50 |
| `card` | `oklch(1 0 0)` | white | `oklch(0.3 0.012 262.9)` | neutral-900 |
| `card-foreground` | `oklch(0.22 0.012 262.9)` | neutral-950 | `oklch(0.97 0.012 262.9)` | neutral-50 |
| `popover` | `oklch(1 0 0)` | white | `oklch(0.3 0.012 262.9)` | neutral-900 |
| `popover-foreground` | `oklch(0.22 0.012 262.9)` | neutral-950 | `oklch(0.97 0.012 262.9)` | neutral-50 |
| `primary` | `oklch(0.546 0.215 262.9)` | 입력 색 | `oklch(0.546 0.215 262.9)` | 입력 색 |
| `primary-foreground` | `oklch(1 0 0)` | white | `oklch(1 0 0)` | white |
| `secondary` | `oklch(0.935 0.012 262.9)` | neutral-100 | `oklch(0.38 0.012 262.9)` | neutral-800 |
| `secondary-foreground` | `oklch(0.3 0.012 262.9)` | neutral-900 | `oklch(0.97 0.012 262.9)` | neutral-50 |
| `muted` | `oklch(0.935 0.012 262.9)` | neutral-100 | `oklch(0.38 0.012 262.9)` | neutral-800 |
| `muted-foreground` | `oklch(0.52 0.012 262.9)` | neutral-600 (보정됨) | `oklch(0.755 0.012 262.9)` | neutral-400 (보정됨) |
| `accent` | `oklch(0.97 0.014 262.9)` | brand-50 | `oklch(0.3 0.129 262.9)` | brand-900 |
| `accent-foreground` | `oklch(0.3 0.129 262.9)` | brand-900 | `oklch(0.97 0.014 262.9)` | brand-50 |
| `destructive` | `oklch(0.54 0.2 25)` | red-600 | `oklch(0.64 0.2 25)` | red-500 (보정됨) |
| `destructive-foreground` | `oklch(1 0 0)` | white | `oklch(0.22 0.012 262.9)` | neutral-950 |
| `border` | `oklch(0.875 0.012 262.9)` | neutral-200 | `oklch(0.38 0.012 262.9)` | neutral-800 |
| `input` | `oklch(0.875 0.012 262.9)` | neutral-200 | `oklch(0.38 0.012 262.9)` | neutral-800 |
| `ring` | `oklch(0.62 0.204 262.9)` | brand-500 | `oklch(0.705 0.154 262.9)` | brand-400 |
| `price-up` | `oklch(0.54 0.2 25)` | red-600 | `oklch(0.705 0.17 25)` | red-400 |
| `price-down` | `oklch(0.54 0.178 255)` | blue-600 | `oklch(0.705 0.157 255)` | blue-400 |
| `price-flat` | `oklch(0.54 0.012 262.9)` | neutral-600 | `oklch(0.705 0.012 262.9)` | neutral-400 |
| `status-success` | `oklch(0.935 0.044 150)` | green-100 | `oklch(0.3 0.082 150)` | green-900 |
| `status-success-foreground` | `oklch(0.38 0.105 150)` | green-800 | `oklch(0.935 0.044 150)` | green-100 |
| `status-warning` | `oklch(0.935 0.044 75)` | amber-100 | `oklch(0.3 0.063 75)` | amber-900 |
| `status-warning-foreground` | `oklch(0.38 0.08 75)` | amber-800 | `oklch(0.935 0.044 75)` | amber-100 |
| `status-danger` | `oklch(0.935 0.033 25)` | red-100 | `oklch(0.3 0.12 25)` | red-900 |
| `status-danger-foreground` | `oklch(0.38 0.15 25)` | red-800 | `oklch(0.935 0.033 25)` | red-100 |
| `status-info` | `oklch(0.935 0.031 255)` | blue-100 | `oklch(0.3 0.099 255)` | blue-900 |
| `status-info-foreground` | `oklch(0.38 0.125 255)` | blue-800 | `oklch(0.935 0.031 255)` | blue-100 |
| `status-neutral` | `oklch(0.935 0.012 262.9)` | neutral-100 | `oklch(0.38 0.012 262.9)` | neutral-800 |
| `status-neutral-foreground` | `oklch(0.46 0.012 262.9)` | neutral-700 | `oklch(0.875 0.012 262.9)` | neutral-200 |

## 대비 리포트

WCAG 2.x 대비비로 검사했다. 글자는 4.5, 글자가 아닌 요소(`ring`, `border`, `input`)는 3.0이 기준이다.

- 결과: 통과 (실패 0개)
- 전체 검사: 48개 (검사 쌍 24개 × light·dark)
- 통과(pass) 40, 보정(adjusted) 4, 경고(warn) 4, 실패(fail) 0

### 보정·경고·실패 항목

| 결과 | 글자 / 배경 | 모드 | 대비 | 기준 | 보정 (토큰: 전 → 후) |
|---|---|---|---|---|---|
| 경고 | `border` / `background` | light | 1.46 | 3 | - |
| 경고 | `border` / `background` | dark | 1.73 | 3 | - |
| 경고 | `input` / `background` | light | 1.46 | 3 | - |
| 경고 | `input` / `background` | dark | 1.73 | 3 | - |
| 보정 | `muted-foreground` / `muted` | light | 4.55 | 4.5 | `muted-foreground`: `oklch(0.54 0.012 262.9)` → `oklch(0.52 0.012 262.9)` |
| 보정 | `muted-foreground` / `muted` | dark | 4.58 | 4.5 | `muted-foreground`: `oklch(0.705 0.012 262.9)` → `oklch(0.755 0.012 262.9)` |
| 보정 | `destructive` / `background` | dark | 4.68 | 4.5 | `destructive`: `oklch(0.62 0.2 25)` → `oklch(0.64 0.2 25)` |
| 보정 | `destructive-foreground` / `destructive` | dark | 4.68 | 4.5 | `destructive`: `oklch(0.62 0.2 25)` → `oklch(0.64 0.2 25)` |

## 다시 생성하기

design-system-generator 1.0.0에 아래 입력을 넣으면 같은 결과물이 나온다. 결과물 파일은 직접 고치지 말고 입력을 바꿔 다시 생성한다.

```json
{
  "brandColor": "#2563eb",
  "name": "acme-bank",
  "domain": "finance",
  "priceConvention": "kr",
  "radius": "md"
}
```
