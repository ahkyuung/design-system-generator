# 커버리지 지도

어떤 코드가 어떤 스펙 ID에 닿는지, 그 ID를 어떤 테스트가 확인하는지 연결한다. 범위 E2E(`yarn test:e2e:scope`)와 `e2e-planner`가 이 표를 읽는다.

> 활성 조건: 앱 생성 후. 경로는 [structure.md](../guides/structure.md) 기준이며, 파일이 생기면 이 표를 같은 커밋에서 고친다.

## 1. 경로 → 스펙 ID

| 경로 (glob) | 스펙 ID |
|---|---|
| `packages/core/src/input.ts` | `INPUT-*` |
| `packages/core/src/color/**`, `packages/core/src/palette.ts` | `PAL-*` |
| `packages/core/src/tokens.ts` | `SEM-*` |
| `packages/core/src/color/contrast.ts`, `packages/core/src/contrast-checks.ts` | `CON-*` |
| `packages/core/src/generate.ts`, `packages/core/src/outputs/**` | `OUT-*` |
| `packages/core/src/designSystemId.ts` | `API-02` |
| `packages/core/src/registry/**` | `API-05`, `API-06` |
| `packages/checker/**` | `CHK-*`, `DS*` |
| `apps/web/src/app/api/**`, `apps/web/src/server/**`, `apps/web/drizzle/**` | `API-*` |
| `apps/web/src/test/**` | `API-*` (테스트 도구: 로컬 DB, 스키마 검증기, shadcn 스키마 fixture) |
| `apps/web/src/app/registry/**` | `API-05`, `API-06`, `API-08` |
| `apps/web/src/features/generator/**` | `WEB-01`, `WEB-02` |
| `apps/web/src/features/preview/**`, `apps/web/src/components/domain/**` | `WEB-03`, `WEB-04`, `SEM-02`, `OUT-06` |
| `apps/web/src/features/report/**` | `WEB-05` |
| `apps/web/src/features/export/**` | `WEB-06` |
| `apps/web/src/app/layout.tsx`, `apps/web/src/app/globals.css` | `WEB-08` (전체) |
| `e2e/_support/**` | 전체 E2E (burn-in 3회) |

## 2. 스펙 ID → 테스트

| 스펙 ID | 단위·통합 | E2E 시나리오 |
|---|---|---|
| `INPUT-*` | `packages/core` input 테스트 | `E2E-GEN-01~04` |
| `PAL-*` | `packages/core` palette·color 테스트 | `E2E-PRV-04~05` |
| `SEM-*` | `packages/core` tokens 테스트 | `E2E-PRV-01~03` |
| `CON-*` | `packages/core` contrast 테스트 | `E2E-RPT-01~04` |
| `OUT-*` | `packages/core` generate·outputs 스냅샷 | `E2E-EXP-01~03` |
| `CHK-*`, `DS*` | `packages/checker` fixture 테스트 | 없음 |
| `API-*` | `apps/web` 단위(`*.test.ts`)·통합(`*.integration.test.ts`) 테스트, `packages/core` designSystemId·registry 테스트 | `E2E-REG-01~05` |
| `WEB-*` | 컴포넌트 단위 테스트(필요 시) | `E2E-GEN-10~13`, `E2E-A11Y-01~04` |
| `DEMO-*` | 없음 | 없음 (`yarn check:examples`) |

## 3. 빈 곳 찾기

`e2e-planner`는 기획 문서의 E2E 시나리오 ID 목록과 `e2e/**/*.spec.ts` 헤더의 `covers:`를 대조해 빈 시나리오를 찾는다. 단위 테스트 빈 곳은 각 기획 문서의 "테스트 기준" 목록과 대조한다.
