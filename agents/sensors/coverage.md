# 커버리지 지도

어떤 코드가 어떤 스펙 ID에 닿는지, 그 ID를 어떤 테스트가 확인하는지 연결한다. 범위 E2E(`yarn test:e2e:scope`)와 `e2e-planner`가 이 표를 읽는다.

> 활성 조건: T8부터 적용(앱과 Playwright 설정이 있다). 경로는 [structure.md](../guides/structure.md) 기준이며, 파일이 생기면 이 표를 같은 커밋에서 고친다.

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
| `apps/web/src/features/generator/**` | `WEB-01`, `WEB-02` (결과 화면 조립 `DesignSystemResult`는 `WEB-03`~`WEB-06`에도 닿는다: `WEB-*`) |
| `apps/web/src/features/preview/**`, `apps/web/src/components/domain/**` | `WEB-03`, `WEB-04`, `SEM-02`, `OUT-06` |
| `apps/web/src/features/report/**` | `WEB-05` |
| `apps/web/src/features/export/**` | `WEB-06` |
| `apps/web/src/app/(generator)/**`, `apps/web/src/app/*.tsx`, `apps/web/src/components/ui/**`, `apps/web/src/components/color-swatch.tsx`, `apps/web/src/lib/utils.ts`, `apps/web/src/lib/routes.ts`, `apps/web/src/lib/contrastSummary*` | `WEB-*` |
| `apps/web/src/lib/api/**` | `API-*`, `WEB-02` |
| `apps/web/src/lib/databaseTarget.ts` | `API-*` (DB 연결 대상 판단: 앱 TLS 규칙, 마이그레이션·테스트·E2E DB 가드) |
| `apps/web/src/app/layout.tsx`, `apps/web/src/app/globals.*`, `apps/web/design-rules.json`, `apps/web/postcss.config.mjs`, `apps/web/components.json` | `WEB-*` (화면 전체) |
| `apps/web/vitest.config.ts`, `apps/web/vitest.integration.config.ts` | 없음 (단위·통합 테스트 설정) |
| `e2e/_support/**`, `playwright.config.ts`, `e2e/tsconfig.json`, `.env.e2e` | 전체 E2E (`e2e/_support/`는 burn-in 3회) |
| `package.json`, `yarn.lock`, `apps/web/package.json`, `apps/web/next.config.ts`, `apps/web/tsconfig.json` | 전체 E2E (의존성·빌드 설정) |

`yarn test:e2e:scope`(`tools/e2e-scope.mjs`)가 이 표를 읽는다. 첫 칸의 `백틱` glob과 둘째 칸의 `백틱` 스펙 ID(패턴)만 쓰고, 둘째 칸에 백틱 ID 없이 "전체"가 있으면 모든 스펙을 고른다. 바뀐 스펙 파일(`e2e/**/*.spec.ts`)은 표와 관계없이 고른다. 문서·하네스 경로(`agents/`, `.claude/`, `tools/`, `*.md` 등)는 표에 없어도 경고하지 않는다.
이름을 바꾼 파일은 옛 경로와 새 경로를 모두 표에 대 본다. 표에 없는 경로가 바뀌면 경고하고 전체 실행(`yarn e2e`)을 권한다. 그 상태에서 고른 스펙이 0개면 범위를 정하지 못한 것이므로 `--list`를 포함해 종료 코드 1로 끝난다(조용히 통과하지 않는다). 표의 ID를 `covers:`로 가진 스펙이 없으면(예: `API-02`) 그 ID를 알림으로 출력한다 — 그 ID는 §2의 단위·통합 테스트가 맡는다.

## 2. 스펙 ID → 테스트

| 스펙 ID | 단위·통합 | E2E 시나리오 |
|---|---|---|
| `INPUT-*` | `packages/core` input 테스트 | `E2E-GEN-01~04` |
| `PAL-*` | `packages/core` palette·color 테스트 | `E2E-PRV-04~05` |
| `SEM-*` | `packages/core` tokens 테스트 | `E2E-PRV-01~03` |
| `CON-*` | `packages/core` contrast 테스트 | `E2E-RPT-01~04` |
| `OUT-*` | `packages/core` generate·outputs 스냅샷 | `E2E-EXP-01~04` |
| `CHK-*`, `DS*` | `packages/checker` fixture 테스트 | 없음 |
| `API-*` | `apps/web` 단위(`*.test.ts`)·통합(`*.integration.test.ts`) 테스트, `packages/core` designSystemId·registry 테스트 | `E2E-REG-01~06` |
| `WEB-*` | `apps/web` 순수 로직 단위 테스트(`features/**/*.util.test.ts`, `features/generator/api/designSystemApi.test.ts`, `components/domain/domainComponents.test.ts`, `app/globals.test.ts`), `WEB-07`은 `src/test/designRules.test.ts`(checker를 자식 프로세스로 실행). 화면 동작은 E2E가 증명한다 | `E2E-GEN-10~20`, `E2E-EXP-05~06`, `E2E-PRV-06`, `E2E-A11Y-01~04` (+ 위 도메인별 E2E가 `WEB-01`~`WEB-06`을 함께 단언) |
| `DEMO-*` | 없음 | 없음 (`yarn check:examples`) |

## 3. 빈 곳 찾기

`e2e-planner`는 기획 문서의 E2E 시나리오 ID 목록과 `e2e/**/*.spec.ts` 헤더의 `covers:`를 대조해 빈 시나리오를 찾는다. 단위 테스트 빈 곳은 각 기획 문서의 "테스트 기준" 목록과 대조한다.
