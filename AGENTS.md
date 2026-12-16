# AGENTS.md

이 저장소에서 일하는 모든 에이전트(Claude Code, Codex)가 처음 읽는 문서다. 규칙 본문은 여기 없다. 작업 범위를 보고 아래 표에서 읽을 문서를 고른다.

## 항상

- 우선순위: 현재 세션의 사용자 지시 > 아래 표가 가리키는 문서 > 메모리
- 금지: main 직접 커밋, 운영 DB 쓰기, 배포·외부 발송, 게이트 우회, 커밋에 AI 저자 표시 → [safety.md](agents/guides/safety.md)

## 작업 범위 → 읽을 문서

| 작업 | 먼저 읽기 | 함께 |
|---|---|---|
| **작업 방식** (모든 작업 시작) | [workflow.md](agents/guides/workflow.md) | |
| 계획 태스크 진행 | [workflow.md](agents/guides/workflow.md), [domain/README.md](agents/guides/domain/README.md) | 스킬 `task-work` |
| **구조** | [structure.md](agents/guides/structure.md) | |
| 기획 확인 | [domain/README.md](agents/guides/domain/README.md) → 해당 도메인 파일 | |
| core·checker 구현 | `agents/guides/domain/<도메인>.md`, [code/](agents/guides/code/README.md) | [checks.md](agents/sensors/checks.md) |
| 화면 | [domain/web.md](agents/guides/domain/web.md), [ui/](agents/guides/ui/README.md), [code/](agents/guides/code/README.md) | `agents/sensors/test-authoring/e2e-<도메인>.md` |
| API·DB | [domain/api.md](agents/guides/domain/api.md), [code/](agents/guides/code/README.md) | [data.md](agents/sensors/environment/data.md) |
| 단위·통합 테스트 | [test-authoring/README.md](agents/sensors/test-authoring/README.md) | [checks.md](agents/sensors/checks.md) |
| E2E 작성·수정 | [test-authoring/README.md](agents/sensors/test-authoring/README.md) → [e2e-common.md](agents/sensors/test-authoring/e2e-common.md) → 도메인 파일 | 스킬 `e2e-heal`, `e2e-prune` |
| 검증 | [checks.md](agents/sensors/checks.md), [coverage.md](agents/sensors/coverage.md) | |
| 리팩터링 | [refactoring/README.md](agents/guides/refactoring/README.md) | |
| **의존성** | [dependencies.md](agents/sensors/environment/dependencies.md) | |
| 키·환경변수 | [secrets.md](agents/sensors/environment/secrets.md) | |
| 외부 API 모킹 | [mocking.md](agents/sensors/environment/mocking.md) | |
| 브랜치·커밋·병합·배포 | [delivery.md](agents/sensors/environment/delivery.md) | 스킬 `github-conflict`(원격·PR이 있을 때) |
| 리뷰 | [review/README.md](agents/guides/review/README.md) | 에이전트 `code-reviewer` |
| 보안 점검 | [security-audit.md](agents/guides/security-audit.md) | 스킬 `security-audit` |
| 모니터링·장애 | [monitoring.md](agents/guides/monitoring.md) | |
| 서브에이전트 위임 | [orchestration.md](agents/guides/orchestration.md) | |
| 하네스 자체 수정 (훅·스킬·이 문서) | [skill-evals.md](agents/sensors/skill-evals.md), [하네스 설계](.claude/jev/docs/2026-12-16-harness-design.md) | `yarn harness:check` |
| 토큰·비용 확인 | | 스킬 `token-report` |

표에 없는 작업이면 가장 가까운 행을 고르고, 보고할 때 "표에 없는 작업"이라고 적는다. 같은 일이 반복되면 이 표에 행을 추가하자고 보고한다.
