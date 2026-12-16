# design-system-generator

브랜드 색 하나와 몇 가지 선택(도메인, 가격 표기 관례, 모서리 둥글기)을 받아서, **AI 코딩 에이전트가 따라 만들 수 있는 디자인 시스템 묶음**(Tailwind v4 테마, 대비 리포트, 규칙 문서, 검사 스크립트, 금융 컴포넌트, shadcn 레지스트리)을 생성하는 도구입니다.

> **현재 단계: 하네스.** 제품(앱·패키지)은 아직 만들지 않았습니다. 이 저장소에는 에이전트가 일하는 규칙과 검증 장치(문서, 훅, 스킬, 검사 도구, CI)와 제품 기획(스펙)만 있습니다. 전후 비교 결과와 스크린샷은 제품이 생긴 뒤 실제 출력으로 채웁니다.

제품 기획: [agents/guides/domain/README.md](agents/guides/domain/README.md)

## 하네스 개요

```
 사람 ──(태스크·스펙 ID)──▶ AGENTS.md ──▶ agents/guides/   무엇을 어떻게 만드나
                          (지도)     └─▶ agents/sensors/  어떻게 확인하나
                                         │
        에이전트 작업 ◀─── 훅 (.claude/jev, .githooks) ───┘
            │               라우팅 · 의존성 게이트 · 커밋 검사 · 이름 검사
            ▼
   검증 사다리 (lint, typecheck, test, harness:check)
            ▼
   태스크 브랜치 커밋 ──▶ 멈춤·보고 ──▶ 사람의 지시로 main 병합
```

- 작업 단위는 계획서([_plan-v0.1.md](agents/guides/domain/_plan-v0.1.md))의 태스크 하나이고, 기록은 커밋으로 남습니다. 에이전트는 태스크를 끝내면 멈추고, main 병합은 사람이 지시할 때만 합니다.
- 요구사항은 스펙 ID(`INPUT-02` 등)로 식별하고, 테스트와 커밋이 그 ID를 가리킵니다.

## 디렉터리

| 경로 | 내용 |
|---|---|
| `AGENTS.md`, `CLAUDE.md` | 에이전트 입구. 작업 범위에 따라 읽을 문서를 안내하는 지도 |
| `agents/guides/` | 기획(`domain/`), 코드·UI 규칙, 작업 방식, 안전, 리뷰, 리팩터링, 보안 점검, 모니터링 |
| `agents/sensors/` | 검증 사다리, 테스트 작성 규칙, 커버리지, 환경 정책(의존성, 키, DB, 배포) |
| `.claude/` | 훅(`jev/`), 스킬, 서브에이전트, 설정 |
| `.agents/`, `.codex/` | Codex용 생성물 (`yarn sync:agents`로 생성, 직접 수정하지 않음) |
| `tools/` | 하네스 검사·평가 스크립트 |
| `.githooks/` | git 훅 (`yarn harness:setup`으로 연결) |
| `.github/` | PR·이슈 템플릿, CI (원격 저장소가 생기면 사용) |

앱 패키지(`apps/web`, `packages/core`, `packages/checker`, `e2e`)는 첫 계획 태스크 이후 생깁니다. 계획된 구조는 [structure.md](agents/guides/structure.md)에 있습니다.

## 설정

필요한 것: [Volta](https://volta.sh) 또는 Node 24 이상

```sh
volta install node@24   # Volta를 쓰는 경우. package.json의 volta 설정이 버전을 고정함
# yarn은 저장소의 .yarn/releases 파일(4.12.0)을 쓰므로 따로 설치할 필요 없음
yarn install
yarn harness:setup      # git 훅 연결 (core.hooksPath=.githooks)
```

선택: 키가 필요한 작업(라우터 판정 등)에서만 `vercel env pull .env.local`로 환경변수를 받습니다. `.env.local`은 커밋하지 않습니다. 자세한 내용은 [secrets.md](agents/sensors/environment/secrets.md).

이전 이름 검사(`yarn name-guard`)는 로컬 목록 파일 `.harness/forbidden-terms.local`을 읽고, 없으면 건너뜁니다. CI에서는 `FORBIDDEN_TERMS` 시크릿을 씁니다.

## 명령

| 명령 | 하는 일 |
|---|---|
| `yarn harness:check` | 하네스 전체 검사 (린트, 타입, 하네스 테스트, 생성물 일치, 이름·링크 검사, 스킬 구조) |
| `yarn lint` / `yarn format` | Biome 검사 / 자동 수정 |
| `yarn typecheck` | TypeScript 검사 |
| `yarn test:harness` | 하네스 단위 테스트 |
| `yarn name-guard` | 이전 이름 검사 |
| `yarn doc-links` | 문서 링크·AGENTS.md 표의 경로 검사 |
| `yarn e2e:lint` | E2E 스펙 정적 검사 |
| `yarn sync:agents` | `.claude/` 원본에서 Codex용 생성물 갱신 (`--check`로 일치만 확인) |
| `yarn skill-evals` | 스킬 구조 검사 (유료 실행은 `--live --skill <이름> --yes`) |
| `yarn harness:setup` | git 훅 연결 |
| `yarn cleanup` | 하네스 임시 산출물 정리 |

앱 명령(`yarn test`, `yarn e2e`, `yarn build`)은 앱 생성 후 추가됩니다. 검증 단계 정의: [checks.md](agents/sensors/checks.md).

## 에이전트가 이 저장소에서 일하는 방식

1. **AGENTS.md**를 먼저 읽고, 작업 범위에 맞는 문서로 이동합니다.
2. 계획 태스크 하나를 받아 `태스크 확인 → 요구 정리 → 테스트 계획 → 구현 → 검증 → 커밋 → 멈춤·보고` 순서로 진행합니다 ([workflow.md](agents/guides/workflow.md)).
3. **훅**이 규칙을 기계적으로 강제합니다. 요청 라우팅(모델·위임 권고), 새 의존성 도입 차단과 승인 절차, 커밋 메시지·AI 저자 표시 검사, 이전 이름 검사, 압축 전후 진행 기록 보존.
4. 금지 사항(main 직접 커밋, 운영 DB 쓰기, 배포, 게이트 우회)은 [safety.md](agents/guides/safety.md)에 있습니다.

## AI 사용 범위

이 저장소의 코드와 문서는 AI 코딩 에이전트와 함께 작성했습니다. 요구사항, 설계 결정, 완료 기준과 검증 방법은 작성자가 정했고, 에이전트는 그 기준 안에서 구현·테스트·문서 초안을 만들었습니다. 모든 변경은 작성자가 검토한 뒤 병합했습니다. 에이전트 작업 규칙은 `AGENTS.md`와 `agents/`에 있습니다.

## 라이선스

미정 (TBD)
