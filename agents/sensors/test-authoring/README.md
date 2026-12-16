# 테스트 작성 규칙

E2E 스펙을 쓰거나 고칠 때 읽는다. **무엇을** 테스트할지는 각 기획 문서(`agents/guides/domain/*.md`)의 "E2E" 절에 있고, 이 폴더는 **어떻게** 쓸지를 정한다. 두 곳에 같은 내용을 쓰지 않는다.

| 파일 | 내용 |
|---|---|
| [e2e-common.md](e2e-common.md) | 모든 E2E 스펙에 적용: 위치, 이름, 셀렉터, 기다리기, 단언, 금지 사항, burn-in, 범위 실행 |
| [e2e-data.md](e2e-data.md) | 로컬 DB, 시드와 정리, 원격 DB 거부, 외부 네트워크 차단, 클립보드 권한 |
| [e2e-generator.md](e2e-generator.md) | `e2e/generator/`: 입력·검증·생성·공유 URL |
| [e2e-preview.md](e2e-preview.md) | `e2e/preview/`: 라이트/다크 미리보기, 팔레트, 도메인 컴포넌트 |
| [e2e-report.md](e2e-report.md) | `e2e/report/`: 대비 리포트 표 |
| [e2e-export.md](e2e-export.md) | `e2e/export/`: 결과물 파일 탭, 복사, 설치 명령 |
| [e2e-registry.md](e2e-registry.md) | `e2e/registry/`: 공개 조회 API, shadcn 레지스트리, 출처 제한 |
| [e2e-a11y.md](e2e-a11y.md) | `e2e/a11y/`: axe, 키보드 전용 흐름, 375px, 포커스 표시 |

**도메인 폴더와 파일은 1:1이다.** 새 도메인 폴더를 만들면 이 표와 `e2e-<도메인>.md`를 같은 커밋에서 추가한다.

## 활성 조건
앱(`apps/web`)이 생긴 뒤부터 적용한다. 그 전에는 규칙 문서만 유지한다.

## 단위 테스트와의 경계
- `packages/core`, `packages/checker`의 계산·변환·규칙 판정은 **단위 테스트**(Vitest)로 검증한다. E2E로 계산 결과의 정확성을 다시 증명하지 않는다.
- E2E는 **사용자가 보고 하는 것**을 검증한다: 화면에 보이는가, 조작이 되는가, 화면·API·저장이 이어지는가.
- API 라우트의 상태 코드·오류 형식은 통합 테스트(Vitest + 로컬 DB)가 주로 맡고, E2E(`e2e/registry/`)는 "공개 주소로 실제로 받아 갈 수 있는가"만 본다.

## 스펙을 쓰기 전 체크리스트
1. 기획 문서의 E2E 절에서 다룰 시나리오 ID를 고른다.
2. 해당 도메인 파일(`e2e-<도메인>.md`)의 필수 단언과 데이터 준비 방법을 읽는다.
3. 이미 같은 시나리오를 다루는 스펙이 있는지 `covers:` 헤더로 검색한다(`grep -r "covers:" e2e/`). 있으면 그 스펙을 고친다.
4. 스펙을 쓰고 `e2e-common.md`의 "완료 기준"을 모두 통과시킨다.

## 서브에이전트
- `e2e-planner`: 기획 문서 E2E 절과 `e2e/`의 `covers:` 헤더를 대조해 빈 시나리오 목록과 계획서를 만든다.
- `e2e-generator`: 계획서대로 스펙을 쓰고 완료 기준까지 통과시킨다.
- `e2e-healer`: 실패한 스펙을 `e2e-heal` 스킬 절차로 고친다.
