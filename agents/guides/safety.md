# 안전·금지

여기 있는 것은 사용자가 그 세션에서 명시적으로 허락하기 전까지 하지 않는다. 허락은 그 건에만 해당한다.

## git
- `main`에 직접 커밋하지 않는다. 작업 브랜치에서 하고, main 병합은 사용자 지시가 있을 때만 한다([delivery.md](../sensors/environment/delivery.md) §1).
- `push --force`, `reset --hard`, 브랜치 삭제, 히스토리 재작성(rebase로 공개 커밋 변경)을 하지 않는다. `github-conflict` 스킬은 이 규칙 안에서 동작한다.
- 커밋 저자는 사용자 본인(git 설정 그대로)이다. **`Co-Authored-By: Claude` 같은 AI 공동 저자 줄, "Generated with …" 표시를 커밋(원격이 생기면 PR 포함)에 넣지 않는다.** `commit-msg` 훅이 막는다.
- 서브에이전트는 스테이징·커밋을 하지 않는다. 커밋은 오케스트레이터(세션 모델)만 한다.

## DB
- 운영·미리보기 DB(Supabase)에 쓰지 않는다. Supabase MCP는 읽기 전용으로만 쓴다.
- 스키마 변경은 Drizzle 마이그레이션 파일로만 하고, 원격 적용은 사람이 한다([data.md](../sensors/environment/data.md)).
- E2E·통합 테스트는 로컬 DB만 쓴다. 원격 주소면 실행 전에 거부된다.

## 배포·외부 발송
- 배포(Vercel 운영 승격), 외부 메시지 발송, 공개 저장소 생성·공개 전환을 하지 않는다.
- GitHub 원격 저장소 생성과 첫 push는 사용자 확인 후에 한다.

## 게이트
- 의존성 설치는 게이트(승인 창 + 취약점 검사)를 거친다. 다른 명령으로 우회하지 않는다(예: `npm install`, 직접 `node_modules` 수정, 스크립트로 설치).
- 훅·검사를 끄거나 건너뛰는 옵션(`--no-verify`, `HUSKY=0`, 설정에서 훅 제거)을 쓰지 않는다. 꼭 필요하면 이유와 위험을 설명하고 승인을 받는다.

## 비밀 값
- 키 값을 출력·로그·커밋·보고에 남기지 않는다. 키가 필요하면 [secrets.md](../sensors/environment/secrets.md)의 출처에서 읽는다.

## 이전 이름
- 작성자의 이전 회사·프로젝트 이름을 저장소 어디에도 쓰지 않는다. 목록은 로컬 파일(`.harness/forbidden-terms.local`)에만 있고 `yarn name-guard`와 커밋 훅이 검사한다.
