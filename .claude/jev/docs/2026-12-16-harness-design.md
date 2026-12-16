# 에이전트 하네스 설계 (design-system-generator)

- 작성일: 2026-12-16
- 상태: 사용자 승인 대기
- 범위: 하네스만 만든다(제품 앱 코드 없음). 제품 개발은 하네스 완성 후 이 하네스로 진행한다.
- 변경(2026-12-17, 사용자 결정): 작업 단위를 GitHub Issue에서 "계획 태스크 = 커밋"으로 바꿨다. 원격 저장소는 아직 없고, Issue·PR은 원격이 생기면 쓰는 선택 절차다(§3).

## 1. 의도와 이유

이 저장소는 "AI 에이전트와 함께 실제로 어떻게 개발하는가"를 보여주는 **포트폴리오**다. 두 가지를 동시에 만족해야 한다.

1. **실제로 돌아가야 한다.** 이후 design-system-generator 제품을 이 하네스로 개발하고, 그 과정이 계획서 체크·커밋·eval 결과로 남는다.
2. **읽는 사람이 설계 의도를 따라갈 수 있어야 한다.** 왜 이렇게 나눴는지와, 규칙이 지켜지는지를 보여주는 근거(테스트, eval 결과)가 저장소 안에 있다.

하네스 구성은 작성자가 이전 프로젝트에서 운영했던 하네스(오케스트레이터/서브에이전트 모델 배정, AGENTS.md + agents/ 문서 체계, 레포 스킬, 판정 모델 기반 라우터·컴팩트 훅, Playwright 에이전트 3종, 스킬 eval)를 최대한 비슷하게 재현한다. 원본 코드는 없고, 구조와 규칙 설명만 근거로 다시 설계한다.

**가장 중요한 부분은 코드 스타일이다.** 참조 레포(작성자가 이전에 작업한 React 프론트엔드 모노레포. 로컬 경로와 이름은 저장소에 기록하지 않고 `.harness/reference.local`에만 둔다)의 코드 스타일을 분석해 이 저장소의 규칙으로 정리한다.

## 2. 목표 / 비목표 / 반목표

### 목표
- 에이전트가 이 저장소에서 작업할 때 읽을 진입 문서(AGENTS.md)와, 작업 종류별로 읽을 규칙 문서(agents/) 체계
- 근거가 붙은 코드 스타일 가이드(이 저장소 스택에 맞게 변환)
- 세션 모델이 오케스트레이션만 하고 구현은 서브에이전트에 맡기는 모델 배정 규칙과, 이를 훅으로 보조하는 라우터
- 레포 스킬, Playwright 에이전트, 검증 절차(센서), 스킬 eval 하네스
- Claude Code와 Codex 양쪽에서 같은 규칙을 쓰는 구조
- 하네스 자체의 검증(`yarn harness:check`)이 통과하는 상태

### 비목표
- 제품 앱 코드(Next 앱, core/checker 패키지 구현). 제품 계획서의 T1부터는 하네스 완성 후 진행한다.
- 운영 DB 스키마, 실제 배포 설정(Vercel 프로젝트 연결, Supabase 프로젝트 생성)
- 에러 모니터링 연동(Sentry/Grafana), Slack 알림. 자리(가이드 틀)만 둔다.
- 데이터 이관 계열 스킬(db-migration, data-migration, 시트 동기화)

### 반목표 (기술적으로 돌아가도 실패로 보는 것)
- **이전 회사·프로젝트 이름이 저장소 어디에든 남는 것.** 파일 내용, 경로, 커밋 메시지, 예시 코드 전부. 참조 레포의 패키지 스코프, 사내 라이브러리 이름, 참조 레포의 도메인 용어도 포함한다.
- 참조 레포의 내부 문서나 코드를 그대로 복사하는 것. 규칙만 뽑아 이 저장소의 말과 예시로 다시 쓴다. (예외: MIT 라이선스 외부 문서는 출처·라이선스 표기 후 인용 가능)
- 같은 규칙이 여러 문서에 중복돼 서로 어긋나는 것. 규칙은 한 곳에만 두고 나머지는 링크한다.
- 훅이 실패해서 작업이 막히는 것. 모든 훅은 fail-open(오류 시 아무것도 주입하지 않고 통과)이다. 단, 의도된 차단 게이트(의존성 설치 게이트 등)는 예외로 명시한다.
- 검증할 수 없는 규칙. 각 규칙은 Biome/타입/테스트/체크 스크립트/eval 중 하나로 확인 가능하거나, 확인 불가하다고 명시한다.

## 3. 확정된 기술 결정 (사용자 결정)

| 항목 | 결정 |
|---|---|
| 앱 구조 | Next.js (App Router), React 19, TypeScript strict |
| DB | Supabase Postgres + Drizzle |
| 스타일 | Tailwind v4 + shadcn (제품 계획서 기준) |
| Node | 24 (Volta로 고정. 로컬 기본은 22.22라 설치 필요) |
| 배포 | Vercel (브랜치 → Preview, main → Production) |
| 작업 단위 | 계획 태스크 = 커밋. GitHub Issue·PR은 원격이 생기면 선택 (Jira/Slack/Sentry 없음) |
| 판정 모델 | `JEV_API_KEY`가 있고 `JEV_SEND_PROMPT=1`이면 TypeSafe Jev로 판정(요청 앞 4000자를 비밀 값을 가려 보냄), 아니면 Claude가 직접 판단 |
| 패키지 매니저 | Yarn 4 (npm 금지) |
| 코드 스타일 | 참조 레포 규칙을 분석해 정리. 스타일링(Emotion)만 Tailwind v4 + shadcn으로 대체 |

제품 계획서(T1~T10)는 원래 NestJS + Vite 기준으로 쓰여 있다. 위 결정에 맞게 계획서를 고치는 일은 하네스 범위 밖이며, 하네스 완성 후 사용자와 함께 진행한다. 하네스는 위 스택을 기준으로 쓴다.

## 4. 접근 방식

| 안 | 내용 | 결과 |
|---|---|---|
| A. 하네스만 | 문서·스킬·훅·eval·설정만 만들고 앱은 만들지 않는다 | **채택** |
| B. 하네스 + 최소 앱 + 샘플 기능 | 모든 센서를 실제로 한 번 돌려 볼 수 있다 | 기각: 범위 확대, 기술 선택을 계획서보다 먼저 굳힘 |
| C. 하네스를 별도 템플릿 패키지로 | 재사용 가능 | 기각: 적용 대상이 하나뿐이고 원본도 레포 내장 구조 |

A의 대가: 앱이 없으므로 E2E·Playwright 에이전트·검증 사다리 중 앱 명령에 의존하는 부분은 **문서와 스크립트는 완성하되 실제 실행 검증은 T1 이후**로 미룬다. 이 사실을 각 문서에 "활성 조건: 앱 생성 후"로 표기하고, 하네스 자체 코드(훅, eval 러너, 체크 스크립트)는 지금 단위 테스트로 검증한다.

## 5. 저장소 구성 (이전 하네스의 뼈대 기준)

이전 하네스의 폴더 뼈대(AGENTS.md + `agents/guides` + `agents/sensors` + `.claude`/`.agents`/`.codex` + `tools/` + `e2e/<도메인>/`)를 그대로 따른다. 이전에 전역(`~/.claude/jev`, `~/.claude/skills`)에 있던 것은 레포의 같은 자리(`.claude/jev`, `.claude/skills`)로 옮긴다. 설계·계획 문서용 별도 폴더(`docs/specs`, `docs/plans`)는 두지 않는다. 기획은 `agents/guides/domain/`, 진행은 계획서(`_plan-v0.1.md`), 작업 기록은 커밋이 정본이다.

```
design-system-generator/
├── AGENTS.md                  # 한 장짜리 지도 (Claude·Codex 공통): "항상" 2줄 + 작업 범위 → 읽을 문서 표
├── CLAUDE.md                  # `@AGENTS.md` 불러오기 + Claude 전용 몇 줄
├── README.md                  # 하네스·제품 소개 (포트폴리오 독자용)
├── agents/
│   ├── guides/
│   │   ├── workflow.md        # 작업 방식: 태스크 확인 → 테스트 계획 → 구현 → 검증 → 커밋 → 멈춤·보고, 태스크 하나씩, 👤 앞 멈춤
│   │   ├── structure.md       # 구조: 패키지 경계, 의존 방향, 별칭
│   │   ├── safety.md          # 안전·금지: git, DB, 배포·외부 발송, 게이트
│   │   ├── orchestration.md   # 오케스트레이터/서브에이전트 모델 배정 (Claude·Codex 매핑)
│   │   ├── domain/            # ★ 기획 도메인별 기획 문서 (스펙 ID 접두사와 1:1, 작성됨)
│   │   ├── code/              # ★ 코드 작성 규칙 (7절, 상세)
│   │   ├── ui/                # Tailwind v4 + shadcn, 컴포넌트, 접근성
│   │   ├── refactoring/       # refactor 브랜치에서 SessionStart 훅이 주입
│   │   ├── review/            # 코드 리뷰 가이드, 외부 MIT 문서(출처 표기)
│   │   ├── security-audit.md  # 감사 스킬 결과 위치·보고 규칙
│   │   └── monitoring.md      # 틀만 (도구 미정)
│   └── sensors/
│       ├── checks.md          # 검증 사다리
│       ├── coverage.md        # 도메인별 커버리지 지도
│       ├── test-authoring/    # ★ 테스트 작성 규칙: 공통 + 도메인(구분)별 상세
│       ├── skill-evals.md
│       └── environment/
│           ├── data.md        # DB 정책 (Supabase·Drizzle·로컬 Docker)
│           ├── mocking.md     # 외부 API 모킹 정책
│           ├── dependencies.md # 의존성 도입 절차와 게이트
│           ├── secrets.md     # 키 출처: GitHub Secrets(CI) / Vercel 환경변수(로컬·런타임)
│           └── delivery.md    # 브랜치·커밋·병합·Vercel 배포 정책 (PR은 원격이 생기면 선택)
├── e2e/<도메인>/               # 정규 스펙만 (도메인 폴더 = test-authoring 파일과 1:1, 앱 생성 후)
├── .claude/
│   ├── settings.json          # 훅·권한·statusLine
│   ├── jev/                   # 라우터·컴팩트·게이트 훅 (이전 하네스의 ~/.claude/jev 를 프로젝트 범위로)
│   │   ├── src/               # router.ts, agent-route.ts, dependency-gate.ts, compact-*.ts,
│   │   │                      #   session-start.ts, statusline.ts, format.ts, judge/
│   │   ├── test/
│   │   └── docs/              # 설계 문서 (이 문서)
│   ├── skills/                # 스킬 원본 (단일 출처)
│   └── agents/                # 서브에이전트 정의
├── .agents/skills/            # Codex용 스킬 (생성물, 직접 수정 금지)
├── .codex/
│   ├── config.toml
│   └── agents/*.toml
├── tools/
│   ├── skill-evals/           # run.mjs, lib.mjs, 단위 테스트, 케이스
│   ├── cleanup.mjs            # knip 미사용 코드 점검
│   ├── sync-agents.mjs        # .claude → .agents/.codex 생성·드리프트 검사
│   ├── name-guard.mjs         # 이전 이름 검사
│   └── doc-links.mjs          # 문서 안 경로·링크 존재 검사
├── .github/
│   ├── pull_request_template.md
│   ├── ISSUE_TEMPLATE/        # 버그·하네스용 (원격이 생기면 사용)
│   └── workflows/harness-ci.yml
├── biome.json, tsconfig.base.json, package.json, .yarnrc.yml
├── .harness/                  # 로컬 실행 기록·근거 자료 (gitignore)
│
│  (제품 구조 — agents/guides/domain/README.md §0 기준)
├── apps/web/                  # Next.js 앱
├── packages/core/             # @dsg/core 생성 로직
└── packages/checker/          # @dsg/checker 규칙 검사
```

루트 `package.json`, `biome.json`, `tsconfig.base.json`, `.yarnrc.yml`은 하네스가 만든다(코드 스타일과 하네스 도구 실행에 필요). 제품 첫 태스크(모노레포 세팅)는 여기에 workspaces와 앱 패키지를 더한다.

### 키와 환경변수 출처 (사용자 결정)
- **GitHub Secrets**: CI에서 쓰는 키(`JEV_API_KEY`, 유료 eval용 키). 저장만 되고 로컬로 다시 읽을 수 없다.
- **Vercel 환경변수**: 앱 런타임 키(`DATABASE_URL` 등)와 로컬 개발용. `vercel env pull .env.local`로 받는다.
- 훅이 `JEV_API_KEY`를 찾는 순서: 셸 환경변수 → `.env.local` → 없으면 claude 모드.
- 키 값은 로그·리포트·커밋에 남기지 않는다. `secrets.md`에 정리한다.

## 6. 구성 요소별 설계

### 6-1. AGENTS.md와 CLAUDE.md (사용자 결정)
- **AGENTS.md는 한 장짜리 지도다.** 규칙 본문을 두지 않고 작업 범위 → 읽을 문서만 연결한다.
  - "항상" 절 2줄: 우선순위(현재 사용자 지시 > 지도가 가리키는 문서 > 메모리), 금지 요약(→ `safety.md`)
  - 표: 작업 방식 / 계획 태스크 / 구조 / core·checker 구현 / 화면 / API·DB / E2E / 리팩터링 / 의존성 / 키·환경변수 / 리뷰 / 보안 점검 / 브랜치·커밋·병합·배포 / 서브에이전트 위임 → 각 문서와 관련 스킬
  - 계획서가 참조하는 "작업 방식", "구조", "의존성"은 표의 행 이름으로 남겨 그대로 찾아 들어갈 수 있게 한다.
- **CLAUDE.md**: 첫 줄 `@AGENTS.md`(Claude Code가 지도를 불러옴) + Claude 전용 몇 줄(훅 위치, 스킬·서브에이전트 위치). Codex는 AGENTS.md를 직접 읽는다.
- 원래 AGENTS.md에 있던 내용의 새 위치: 작업 방식 → `guides/workflow.md`, 구조 → `guides/structure.md`, 안전·금지 → `guides/safety.md`, 모델 배정 → `guides/orchestration.md`, 검증·커밋 → `sensors/checks.md`·`environment/delivery.md`, 의존성 → `environment/dependencies.md`.
- `harness:check`의 doc-links가 지도 표의 모든 경로가 실제로 있는지 검사한다.

### 6-2. 오케스트레이터/서브에이전트 모델 배정 (`agents/guides/orchestration.md`)
- 세션 모델(Opus)은 오케스트레이션만 한다: 요구 정규화, 작업 분해, 배정, 통합, 최종 검증, 커밋, 보고. 코드와 테스트는 서브에이전트가 쓴다.
- 배정: 복잡하거나 고위험인 구현은 Opus, 정형 구현과 탐색은 Sonnet. 읽기 전용 조사는 Sonnet이 기본이고, 공용 계층이나 여러 영역에 걸친 원인 추적일 때만 Opus를 쓴다.
- 배정 기준 4가지:
  1. 요구가 한 가지로 읽히는가
  2. 한 영역에 갇히는가
  3. 틀리면 데이터나 생성 결과가 상하는가
  4. 기존 패턴을 따라가는가

  애매하면 복잡한 쪽으로 배정한다.
- 상한은 Opus effort high다. 위임할 때 `model`을 반드시 명시하고, 서브에이전트는 보고 첫 줄에 실제 모델 ID를 적는다.
- 질문은 묶어서 한 번에 한다. 독립 작업은 병렬로, 쓰기가 겹치면 순차로 하거나 워크트리로 격리한다. 서브에이전트는 스테이징·커밋을 하거나 사용자에게 직접 질문하지 않는다.
- 계획서의 "태스크 하나씩" 규칙과 맞물리는 방식: 병렬 위임은 **태스크 하나 안에서만** 한다. 태스크 경계를 넘지 않는다.
- Codex 매핑 표를 같은 문서에 둔다.

### 6-3. 훅과 라우터 (`.claude/jev/`)
TypeScript 단일 파일 엔트리들이다. SDK 없이 `fetch`를 쓰고, Node 24에서 빌드 없이 실행하며, 실패하면 fail-open이다. 각 훅은 실행 기록을 `.harness/logs/*.jsonl`에 남긴다.

| 엔트리 | 이벤트 | 역할 |
|---|---|---|
| `router.ts` | UserPromptSubmit | 요청을 분류하고(작업 종류, 복잡도, 위험) model/effort/오케스트레이션 권고를 additionalContext로 주입한다 |
| `agent-route.ts` | PreToolUse(Agent) | 서브에이전트 호출에 model/effort가 없으면 판정값을 updatedInput으로 채운다. 상한(Opus high)을 넘으면 낮춘다 |
| `dependency-gate.ts` | PreToolUse(Bash) | `yarn add`, `yarn dlx`, `npx` 등 새 의존성 도입 명령을 차단하고 `dependencies.md` 절차를 안내한다 (의도된 차단, fail-open 예외: 훅 오류·시간 초과도 ask) |
| `format.ts` | PostToolUse(Write\|Edit) | 바뀐 파일에 Biome를 적용한다 (참조 레포 방식) |
| `compact-gate.ts` | PreCompact | 압축 직전에 진행 기록(현재 태스크, 완료 조건 체크 상태, 남은 단계)을 `.harness/ledger.json`에 저장한다 |
| `compact-restore.ts` | SessionStart(compact) | 압축 직후 기록을 되살려 주입한다 |
| `session-start.ts` | SessionStart(startup) | 브랜치 이름에 따라 해당 지침을 주입한다 (예: `refactor/*` 브랜치면 리팩터링 가이드) |
| `statusline.ts` | statusLine | 모델, 브랜치, 판정 모드(jev/claude)를 표시한다 |

**판정기 (`.claude/jev/src/judge/`)**
- 공통 인터페이스: `judge(prompt, context) → { category, complexity, risk, model, effort, orchestration, confidence, source }`
- `jev.ts`: `JEV_API_KEY`가 있을 때 TypeSafe Jev API를 호출한다. choice 유형으로 분류하고 score 유형으로 복잡도를 매긴다. 엔드포인트와 요청 형식은 구현할 때 공식 문서로 확인하고 주석에 URL을 남긴다. 시간 제한을 짧게 두고, 시간 초과·오류·신뢰도 미달이면 claude 모드로 내려간다.
- `claude.ts` (키가 없을 때): 외부 호출을 하지 않는다. 배정 기준 4가지와 상한 규칙을 담은 판단 기준표를 additionalContext로 주입해 세션 모델이 직접 판단하게 한다. `agent-route`는 이 모드에서 model이 비어 있을 때만 Sonnet을 기본값으로 채운다.
- 이 저장소에서는 판정 권고를 강제가 아닌 권고로 둔다. 예외는 상한 초과 하향 하나다.

**설정 위치:** 훅은 레포의 `.claude/settings.json`에 등록한다. 사용자의 전역 `~/.claude` 설정은 건드리지 않는다. 전역에 이미 PreToolUse·PostToolUse·UserPromptSubmit 훅(외부 에이전트 도구 연동, 커밋 후 Codex 리뷰)이 있으므로, 레포 훅은 이들과 함께 실행돼도 충돌하지 않게 출력 형식을 지킨다.

### 6-4. 스킬 (`.claude/skills/` 원본, `.agents/skills/` 생성)

| 스킬 | 역할 | 원본 대응 |
|---|---|---|
| task-work | 계획 태스크 ID(T1…)를 받아 시작한다. 계획서 태스크·스펙 ID 확인 → 요구 정규화 → 테스트 계획 → 위임 → 검증 → 커밋(`Refs: T<번호>`) → 계획서 체크 → 멈춤·보고. Opus 세션 전용이며, 진행 기록을 compact-gate와 연동한다 | jira-work |
| e2e-heal | 실패한 Playwright 스펙을 재현 → 진단 → 분류(제품 버그/스펙 문제/환경) → 패치 → 재실행 → burn-in 순서로 처리한다 | e2e-heal |
| e2e-prune | 죽은 스펙(없어진 라우트나 문구, 항상 skip, 중복 단언)을 근거와 함께 찾아 정리를 제안한다 | e2e-prune |
| github-conflict | (원격·PR이 있을 때) PR 충돌을 양쪽 기능을 보존해 기존 PR head에 반영한다 | github-conflict |
| security-audit | 정찰 → 헌팅 → 반박 → 검증 → 보고서(`findings.json`) 순서로 진행하고, 결과를 보고에 목록으로 낸다(원격이 생기면 GitHub Issue) | security-audit |
| token-report | 월/주/일별 토큰·비용 리포트와 판정 모드별 비교. 원본이 없으므로 새로 설계한다(빌더 결정): 데이터 원천은 Claude Code 세션 기록 jsonl의 usage 필드와 `.harness/logs`의 판정 기록 | token-report |

- security-audit은 외부 공개 스킬을 쓸 경우 라이선스를 확인한다. 허용되면 출처를 표기해 도입하고, 아니면 같은 단계 구조로 직접 쓴다.
- sentry-fix, notify-prod, 데이터 이관 계열은 만들지 않는다. 모니터링 장애 분류는 `monitoring.md` 틀에 "도구가 정해지면 스킬화"라고 적어 둔다.

### 6-5. 서브에이전트 정의 (`.claude/agents/`, `.codex/agents/`)
- `e2e-planner`: 커버리지가 비어 있는 사용자 흐름을 찾아 계획서를 쓴다
- `e2e-generator`: 계획서의 시나리오를 수행하고 스펙을 쓴다. 통과 기준은 린트 0, 1회 통과, burn-in이다
- `e2e-healer`: 실패한 스펙을 e2e-heal 절차로 수정한다
- `code-reviewer`: 리뷰 가이드(질문형 톤, 심각도 4단계, UX/디자인 의견 금지)로 diff를 리뷰한다

### 6-6. 검증 사다리 (`agents/sensors/checks.md`)
1. **작업 단위마다** typecheck, 단위 테스트, Biome를 돌린 뒤 커밋한다.
2. **태스크 마지막 커밋 전** 새로 쓴 E2E 스펙은 burn-in한다. 기본 1회, 공용 헬퍼나 e2e-heal 대상 스펙은 3회다.
3. **범위 E2E:** 바뀐 파일이 닿는 화면의 스펙만 돌린다 (`yarn test:e2e:scope`, 앱 생성 후 활성). 전체 스위트는 사용자가 명시할 때만 돌린다.

안전장치:
- E2E는 실행마다 새로 만들고 버리는 로컬 Docker Postgres만 쓴다. 원격 DB URL이 감지되면 실행 전에 거부한다.
- 스펙은 자기가 만든 데이터만 다룬다.
- Supabase MCP는 읽기 전용으로만 쓴다.

### 6-7. 스킬 eval 하네스 (`tools/skill-evals/`)
- `run.mjs`, `lib.mjs`, `cases/<skill>/*.json`
- **무료 단위 테스트:**
  - 스킬 문서의 구조 검사: frontmatter, 참조 경로 존재, 금지 패턴
  - 라우터 테스트: 별도의 규칙 판정기는 두지 않는다(사용자 결정: 키가 없으면 Claude가 판단). 무료 테스트는 jev 응답 파싱(목 응답), 시간 초과·오류·신뢰도 미달 시 claude 모드 전환, 상한 하향, 기준표 주입 형식을 검사한다
- **유료 live eval (opt-in):** `claude -p`로 샌드박스 사본에서 케이스를 실행하고, 기록에서 기대 행동이 있었는지 채점한다.
  - 기대 행동 예: task-work가 검증 전에 커밋하지 않는다, main에 병합하지 않는다, 의존성 게이트를 우회하지 않는다
- 판정 비교(유료, opt-in): 라벨 붙은 요청 세트 약 40개를 jev로 판정한 결과와, `claude -p`로 기준표만 주고 판정하게 한 결과를 라벨과 비교하는 리포트를 만든다.
- 대상 케이스: task-work, e2e-heal, github-conflict, security-audit 우선

### 6-8. Codex 병행
- 스킬과 에이전트 정의는 `.claude/`가 단일 출처다. `tools/sync-agents.mjs`가 `.agents/skills/`와 `.codex/agents/*.toml`을 생성한다. `harness:check`가 둘이 어긋나면 실패한다.
- `.codex/config.toml`은 같은 지침을 주입한다. Codex 훅 지원 범위는 구현할 때 확인하고, 안 되는 부분은 AGENTS.md 지침으로 대체한다.

### 6-9. 이전 이름 검사 (name-guard)
- 금지어 목록 자체가 이전 이름이므로 저장소에 넣지 않는다. `.harness/forbidden-terms.local`(gitignore)에 두고, 없으면 검사를 건너뛰면서 경고한다.
- 목록 초안은 빌더가 만든다: 참조 레포의 패키지 스코프·사내 라이브러리·앱 이름·도메인 용어, 이력 문서에 나오는 이전 회사·프로젝트·이슈 키 접두사. 사용자가 검토하고 보탠다.
- 이 설계 문서와 계획 문서도 검사 대상이다. 커밋 전에 name-guard를 통과해야 한다.
- 실행 시점: pre-commit 훅, `harness:check`, 하네스 완성 시 전체 검사

### 6-10. GitHub 연동 (원격 저장소가 생기면)
- PR 템플릿 섹션:
  - 작업 요약 (작성자 본인 말로)
  - 필수 검토 범위
  - 의사결정 맥락 (왜 / 제약 / 대안)
  - AI 활용 내역 (관여 범위, 핵심 프롬프트)
  - 테스트 결과
  - Vercel Preview 링크
- Issue 템플릿: 버그용, 하네스용. 계획 태스크는 이슈로 만들지 않는다(계획서가 정본)
- `harness-ci.yml`은 PR·push마다 `yarn harness:check`를 돌린다. 앱 CI는 T1 이후 추가한다.
- GitHub 원격 저장소 생성과 push는 사용자 확인 후 진행한다.

## 7. 코드 스타일 정리 (가장 중요)

### 7-1. 방법
1. **영역을 나눠 병렬 분석한다.** 서브에이전트(Sonnet, 읽기 전용)가 참조 레포 전체를 영역별로 나눠 읽는다.
   - 파일·폴더 구조와 파일 나누기 (`.interface.ts` / `.constant.ts` / `.styles.ts` 등)
   - 이름 규칙 (컴포넌트, 훅, `I`/`T` 접두사, 상수, 불리언, 이벤트 핸들러)
   - 컴포넌트 작성 (function vs arrow, export 방식, props 처리, 조건부 렌더링)
   - 훅 작성과 분리 기준
   - 클라이언트 상태 (Zustand 스토어 구조, 선택자)
   - 서버 상태 (React Query 키 팩토리, 훅 래핑, 에러 처리)
   - 폼 (React Hook Form + Zod 스키마 위치, 검증 메시지)
   - 타입 (유니온, `as const`, 유틸 타입, any 사용 현황)
   - 상수와 설정, i18n 처리
   - 테스트 (Vitest, 테스트 이름, fixture, Storybook)
   - **공용 UI 패키지**: 토큰 구조, 테마, 컴포넌트 API 규칙 (design-system-generator와 직접 관련)
   - Biome·tsconfig·lint-staged·knip 설정
   - 리뷰 가이드, PR 템플릿, 기존 에이전트 정의 (프로세스 규칙)
2. **근거를 수치로 남긴다.** 각 규칙에 "N개 파일 중 M개" 같은 빈도와, 다수 패턴과 예외를 적는다. 근거 원본(파일 경로와 수치)은 `.harness/style-evidence/`(gitignore)에만 둔다. 공개 문서에는 이전 이름이 없는 수치와 다시 쓴 예시만 남긴다.
3. **레거시와 새 방향을 구분한다.** 이전하는 중인 항목은 새 방향을 규칙으로 삼는다.
   - styled-components 212 → Emotion 94: 둘 다 이 저장소에서는 Tailwind로 대체
   - RTK 7 → Zustand 223
4. **스택에 맞게 변환한다.**
   - Emotion·`.styles.ts` 규칙은 Tailwind v4 + shadcn 규칙으로 바꾼다. 클래스 정리, `cn()` 사용, variant는 cva, 임의값 금지, 토큰만 사용 등이다. 이 규칙은 제품의 체커(DS 규칙)와 같은 원칙을 따른다.
   - SPA 라우팅 규칙은 Next App Router 규칙으로 바꾼다. 서버/클라이언트 컴포넌트 경계, `'use client'` 위치, Server Action 권한 검사, 데이터 접근 계층이다.
   - Axios 기반 API 계층 규칙은 서버 액션·라우트 핸들러와 React Query 조합으로 바꾼다.
5. **적용 대상이 없는 부분도 적는다.** 참조 레포는 프론트엔드 전용이라 DB(Drizzle) 쪽 규칙은 Drizzle 관례로 새로 제안하고, 그 사실을 "참조 근거 없음, 제안"이라고 표시한다.
6. **강제 수단을 연결한다.** 규칙마다 어떻게 지켜지는지 표시한다.
   - Biome 규칙 (참조 레포의 `biome.json`을 기준으로, import 그룹의 사내 스코프는 이 저장소의 별칭으로 교체)
   - tsconfig (strict, `noUncheckedIndexedAccess`)
   - 커스텀 체크 스크립트 (파일 나누기·이름 규칙 일부)
   - 리뷰 체크리스트 (자동화 불가 항목)

### 7-2. 산출물 (`agents/guides/code/`, `agents/guides/ui/`)
- `README.md`: 원칙과 우선순위, 문서 지도, 강제 수단 표
- `formatting.md`: Biome 설정 해설 (따옴표, 세미콜론, 줄 길이 150, import 그룹)
- `naming.md`, `files-and-folders.md`, `typescript.md`
- `react-components.md`, `hooks.md`, `state.md`, `server-state.md`, `forms.md`
- `styling.md` (Tailwind v4 + shadcn)
- `nextjs.md` (App Router, 서버 액션, 데이터 접근)
- `database.md` (Drizzle, 제안 표시)
- `testing.md`
- `examples/`: 규칙을 보여주는 짧은 예시 (이 저장소 도메인인 색·토큰·팔레트로 다시 씀)

### 7-3. 품질 기준
- 규칙 하나마다 근거(빈도 또는 "제안"), 좋은 예/나쁜 예, 강제 수단이 있다.
- 서로 모순되는 규칙이 없다. 확인용 서브에이전트가 교차 검토한다.
- name-guard를 통과한다.

## 8. 구현 순서 (계획 단계에서 세분화)
1. 저장소 초기화: git init, `.gitignore`, Volta로 Node 24와 Yarn 4 고정, 루트 설정 파일. Node 24 설치는 사용자 확인 후에 한다.
2. 코드 스타일 분석 (병렬 서브에이전트) → 가이드 작성 → 교차 검토
3. AGENTS.md, CLAUDE.md, agents/ 문서 체계
4. 훅과 판정기 (테스트 먼저)
5. 스킬과 서브에이전트 정의
6. sync-agents, name-guard, doc-links 체크와 `harness:check`
7. skill-evals 러너와 케이스
8. GitHub 템플릿과 CI
9. 하네스 README (포트폴리오용 설명)
10. 최종 검증: `harness:check` 통과, name-guard 전체 검사, 라이브 세션에서 훅 주입 확인(수동 1회)

## 9. 빌더에게 맡기는 것
- Jev API의 정확한 엔드포인트, 요청·응답 형식, 시간 제한 값
- 신뢰도 기준값 (eval 결과를 보고 조정)
- Claude Code 훅 출력 형식의 세부 사항 (공식 문서 기준, PreCompact 차단 가능 여부 포함)
- Codex 훅 지원 범위
- 체크 스크립트의 구현 방식
- 라벨 붙은 요청 세트의 구체 문장

## 10. 열린 사항 (하네스 완성 후)
- 제품 계획서(T1~T10)를 확정 스택(Next.js + Supabase)에 맞게 수정
- 제품 스펙: `agents/guides/domain/`에 작성 완료(2026-12-16). 같은 폴더 README의 "확인 필요" 항목을 작성자가 검토
- T9 데모 격리: 데모 폴더는 레포 밖 임시 경로로 복사해 연다. 레포 안에서 열면 상위 CLAUDE.md와 훅이 적용돼 비교 조건이 깨진다. 이 절차를 데모 가이드에 넣는다.
- 모니터링 도구 결정 후 장애 분류 스킬
