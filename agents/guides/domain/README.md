# 기획 문서: design-system-generator v0.1

이 폴더는 제품 기획(스펙)의 정본이다. 도메인마다 파일 하나를 두고, 요구사항마다 ID를 붙인다.
구현·테스트·커밋은 이 ID로 스펙을 가리킨다. 스펙과 코드가 다르면 코드를 고치거나, 스펙을 먼저 고치는 커밋을 낸다. 조용히 어긋나게 두지 않는다.

| 파일 | ID 접두사 | 내용 | E2E 시나리오 → 작성 규칙 |
|---|---|---|---|
| [input.md](input.md) | `INPUT` | 사용자 입력과 정규화 | `E2E-GEN-01~04` → e2e-generator |
| [palette.md](palette.md) | `PAL` | OKLCH 팔레트 생성 | `E2E-PRV-04~05` → e2e-preview |
| [tokens.md](tokens.md) | `SEM` | 의미 토큰과 금융 도메인 토큰 | `E2E-PRV-01~03` → e2e-preview |
| [contrast.md](contrast.md) | `CON` | 대비 검증과 자동 보정 | `E2E-RPT-01~04` → e2e-report |
| [outputs.md](outputs.md) | `OUT` | 생성 결과물 (테마 CSS, 규칙 문서, 컴포넌트) | `E2E-EXP-01~04` → e2e-export |
| [checker.md](checker.md) | `CHK`, `DS` | 디자인 규칙 검사 스크립트 | 없음 (단위 테스트) |
| [api.md](api.md) | `API` | 생성 API, 저장, shadcn 레지스트리 | `E2E-REG-01~06` → e2e-registry |
| [web.md](web.md) | `WEB` | 생성기 화면 | `E2E-GEN-10~20`, `E2E-EXP-05~06`, `E2E-PRV-06`, `E2E-A11Y-01~04` → e2e-generator, e2e-export, e2e-preview, e2e-a11y |
| [demo.md](demo.md) | `DEMO` | 규칙 적용 전후 비교 데모 | 없음 (수동 절차) |

각 파일의 "E2E 시나리오" 절은 **무엇을** 테스트할지, `agents/sensors/test-authoring/`은 **어떻게** 쓸지를 정한다.

이 파일에는 전체에 걸친 내용(§0 개요, 원칙 `P`, 용어, 완료 기준 `DONE`, §11 README 구성)을 둔다.

[`_plan-v0.1.md`](_plan-v0.1.md)는 작업 계획(T1~T11)이자 진행의 정본이다. 태스크 하나가 작업 단위다([workflow.md](../workflow.md) §1).

---

## §0. 개요

### 무엇인가
브랜드 색 하나와 몇 가지 선택(도메인, 가격 표기 관례, 모서리 둥글기)을 받아서, **AI 코딩 에이전트가 따라 만들 수 있는 디자인 시스템 묶음**을 생성하는 도구다.

생성 결과물:
- Tailwind v4 테마 CSS (라이트/다크 의미 토큰)
- 대비 검증 리포트 (WCAG 2.x, 자동 보정 포함)
- 에이전트용 규칙 문서 `AGENTS.md`, 사람용 설명서 `DESIGN.md`
- 규칙 검사 설정 `design-rules.json`과 검사 스크립트 `check-design-rules.mjs`
- 금융 도메인 컴포넌트 `StatusBadge`, `PriceText`
- 위 묶음을 `shadcn` CLI로 설치할 수 있는 레지스트리 주소

### 왜 만드는가
AI 에이전트에게 화면을 맡기면 `bg-blue-500`, `text-[#333]` 같은 임의 색, 대비가 부족한 글자색, 도메인 관례와 다른 색(한국 증권 화면에서 상승을 초록으로 표시 등)이 자주 나온다.
토큰과 규칙과 검사 도구를 **한 묶음으로** 주면 에이전트가 따라오는지, 그리고 그 차이를 **숫자로** 보여줄 수 있는지가 이 프로젝트의 질문이다. 데모(`DEMO`)가 그 답을 기록한다.

### 누가 쓰는가
shadcn + Tailwind v4 프로젝트에서 AI 에이전트와 함께 화면을 만드는 개발자.

### 기술 스택
| 영역 | 선택 |
|---|---|
| 앱 | Next.js (App Router), React 19, TypeScript strict (`noUncheckedIndexedAccess`) |
| 스타일 | Tailwind v4 + shadcn |
| DB | Supabase Postgres + Drizzle |
| 런타임 | Node 24 (Volta 고정) |
| 패키지 | Yarn 4 workspaces |
| 테스트 | Vitest (단위), Playwright (E2E), `@axe-core/playwright` (접근성) |
| 배포 | Vercel (브랜치 → Preview, main → Production) |

### 저장소 구성 (제품)
```
apps/web/           # Next.js 앱: 생성기 화면, API 라우트, 레지스트리 라우트
packages/core/      # 생성 로직 (순수 함수, 프레임워크 의존 없음) — @dsg/core
packages/checker/   # 규칙 검사 스크립트 (단일 .mjs, Node 내장 모듈만) — @dsg/checker
e2e/<도메인>/        # Playwright 스펙
examples/           # 데모 전후 비교 (워크스페이스 밖 독립 프로젝트)
```

`packages/core`는 Next.js와 DB를 모른다. 같은 입력이면 어디서 실행해도 같은 결과를 낸다(`P-01`).

---

## 원칙 (P)

| ID | 원칙 | 확인 방법 |
|---|---|---|
| `P-01` | **결정성.** 같은 입력이면 같은 결과물(파일 내용·순서까지)이 나온다. 시각, 난수, 환경에 따라 달라지는 값을 결과물에 넣지 않는다. | 같은 입력 두 번 생성 후 비교하는 테스트 (`OUT-01`) |
| `P-02` | **입력만 저장한다.** 결과물은 저장하지 않고 필요할 때 다시 생성한다. ID는 정규화된 입력과 생성기 주 버전의 해시다. 같은 입력이면 같은 ID다. | 키 순서만 다른 입력 → 같은 ID 테스트 (`API-02`) |
| `P-03` | **접근성은 기본값이다.** 생성된 토큰은 대비 기준을 통과하거나, 통과하지 못하면 그 사실이 리포트에 남는다. 숨기지 않는다. | `CON-05` 리포트, 웹 axe 검사 (`WEB-08`) |
| `P-04` | **결과물은 대상 프로젝트에 추가 의존성을 요구하지 않는다.** shadcn 기본 구성(`cn`, `cva`) 이상은 쓰지 않는다. 검사 스크립트는 Node 내장 모듈만 쓴다. | `OUT-06`, `CHK-07` |
| `P-05` | **수치를 꾸미지 않는다.** 데모와 README는 실제 실행 출력만 인용한다. | `DEMO-04`, §11 |

---

## 용어

| 용어 | 뜻 |
|---|---|
| 팔레트 | 한 색상(hue)에 대해 밝기 단계 11개(50~950)로 만든 색 묶음. 예: brand-500 |
| 의미 토큰 | 용도로 이름 붙인 색. 예: `primary`, `muted-foreground`. 팔레트 단계를 가리킨다 |
| 도메인 토큰 | 특정 도메인에서만 쓰는 의미 토큰. v0.1은 금융(`price-up`, `status-success` 등) |
| 모드 | `light` / `dark` |
| 검사 쌍 | 대비를 재는 (글자 토큰, 배경 토큰, 모드) 묶음 |
| 보정 | 대비 미달인 쌍을 통과시키려고 토큰의 밝기(L)를 옮기는 것 |
| 레지스트리 | shadcn CLI가 `npx shadcn add <URL>`로 받아 설치하는 JSON 항목 |

---

## 완료 기준 (DONE)

v0.1은 아래가 모두 참일 때 끝난다.

| ID | 기준 | 검증 |
|---|---|---|
| `DONE-01` | 루트에서 `yarn lint && yarn typecheck && yarn test && yarn build` 통과 | CI |
| `DONE-02` | 대표 입력 2개(`#2563eb` finance kr, `#facc15` finance global)의 결과물 스냅샷이 있고, 두 리포트 모두 `passed: true` | `packages/core` 테스트 |
| `DONE-03` | 검사 규칙 7개(`DS001`~`DS007`)가 각각 pass fixture 0건, fail fixture 1건 이상 | `packages/checker` 테스트 |
| `DONE-04` | API 시나리오 5개 통과 (아래) | API 통합 테스트 |
| `DONE-05` | E2E 흐름 통과 (아래) | `yarn e2e` |
| `DONE-06` | 데모 전후 검사 결과가 실제 실행 출력으로 커밋됨 | `examples/results/` |

### DONE-04 API 시나리오
1. 올바른 입력으로 생성 요청 → `201`, `id`와 결과물 반환
2. 같은 내용을 키 순서만 바꿔 다시 요청 → `200`, 같은 `id`
3. 잘못된 입력(색 형식 오류) → `400`, 어떤 필드가 왜 틀렸는지 포함
4. 없는 `id` 조회 → `404`
5. 레지스트리 항목 조회 → shadcn 레지스트리 항목 스키마 검증 통과

### DONE-05 E2E 흐름
입력(색·이름·도메인·관례·둥글기) → 생성 → 라이트/다크 미리보기 확인 → 대비 리포트 확인 → 파일 하나 복사 → 공유 URL로 새로 접속해 같은 결과 확인. 키보드만으로 끝까지 진행 가능해야 한다.

---

## §11. README 구성

루트 `README.md`는 이 순서로 쓴다.

1. **한 줄 소개**와 결과물 스크린샷 1장
2. **전후 비교 결과**: `examples/results/`의 실제 출력 인용 (가공·요약 금지, `P-05`)
3. **흐름 그림**: 입력 → 팔레트 → 토큰 → 대비 보정 → 결과물 → 레지스트리 (Mermaid)
4. **실행 방법**: 설치, 개발 서버, 테스트, 검사 스크립트 단독 실행
5. **구조**: 패키지별 역할 한 줄씩
6. **설계 결정**: 항목마다 3~5줄, "무엇을 → 왜 → 대안과 버린 이유" 순서
   - 최소 항목: OKLCH를 쓴 이유, 결과물을 저장하지 않는 이유(`P-02`), 검사 스크립트를 단일 파일로 둔 이유(`CHK-07`), 대비 보정 방향 규칙(`CON-03`)
7. **AI 사용 범위**: 아래 문구 그대로
8. **한계와 다음 단계**

### AI 사용 범위 문구
> 이 저장소의 코드와 문서는 AI 코딩 에이전트와 함께 작성했습니다. 요구사항, 설계 결정, 완료 기준과 검증 방법은 작성자가 정했고, 에이전트는 그 기준 안에서 구현·테스트·문서 초안을 만들었습니다. 모든 변경은 작성자가 검토한 뒤 병합했습니다. 에이전트 작업 규칙은 `AGENTS.md`와 `agents/`에 있습니다.

---

## 확인 필요 (제안 값으로 구현됨 — 사용자 확인 대기)

계획서에 없어 이 스펙에서 제안한 값들이다. 모두 제안 값 그대로 구현돼 있지만 사용자가 아직 명시적으로 확인하지 않았다. 확인되면 이 절에서 지우고, 값을 바꾸면 스펙 파일과 아래 구현 위치를 같은 커밋에서 고친다.

| 항목 | 구현 위치 |
|---|---|
| `PAL-02` 밝기 표와 `PAL-03` 채도 계수 표의 구체 숫자 | `packages/core/src/palette.constant.ts` |
| `SEM-01` 의미 토큰의 팔레트 단계 매핑 | `packages/core/src/tokens.constant.ts` |
| `SEM-02` 도메인 팔레트의 고정 색상각(hue) | `packages/core/src/palette.constant.ts`, `packages/core/src/tokens.constant.ts` |
| `CHK-03` 규칙 `DS006`, `DS007`의 내용 (계획서에는 번호만 있음) | `packages/checker/src/check-design-rules.mjs` (기본 등급 `DS006` warn, `DS007` error) |
| `API-02` ID 길이(16자)와 생성기 주 버전을 ID에 넣는 방식 | `packages/core/src/designSystemId.ts` |
| `DEMO-01` 데모 프롬프트 문구 | `examples/prompt.md` (`tools/examples-prompt.test.mjs`가 demo.md 인용문과 같은지 확인) |
