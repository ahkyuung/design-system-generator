# 데이터와 DB

> 활성 조건: 앱 생성 후.

## 1. 환경

| 환경 | DB | 누가 쓰나 |
|---|---|---|
| 로컬 개발 | Docker Postgres (`docker compose up db`, 포트 54322) | 개발자, 에이전트 |
| 통합 테스트·E2E | 실행마다 새로 만들고 지우는 로컬 Postgres (포트 54329) | 테스트 ([e2e-data.md](../test-authoring/e2e-data.md)) |
| Preview | Supabase (미리보기 프로젝트 또는 브랜치) | Vercel Preview 배포 |
| Production | Supabase 운영 프로젝트 | Vercel Production 배포 |

에이전트는 로컬 두 줄만 쓴다. Supabase는 MCP로 **읽기만** 한다(스키마 확인, 행 수 확인).

## 2. 스키마와 마이그레이션 (Drizzle)

- 스키마 정의: `apps/web/src/server/db/schema.ts` 한 곳.
- 변경 절차: 스키마 수정 → `drizzle-kit generate`로 마이그레이션 SQL 생성 → 생성된 SQL을 읽고 확인 → 로컬에 적용 → 테스트 → 커밋.
- 생성된 마이그레이션 파일은 손으로 고치지 않는다. 잘못됐으면 스키마를 고치고 다시 생성한다.
- 데이터를 지우거나 컬럼을 없애는 변경은 커밋 본문과 보고에 영향(몇 행, 되돌리는 법)을 적고 멈춘다.
- **원격(Preview·Production) 적용은 사람이 한다.** 에이전트는 `drizzle-kit push`·`migrate`를 원격 주소로 실행하지 않는다.

## 3. 접근 계층

- Drizzle 호출은 `apps/web/src/server/repositories/`에만 있다. 라우트 핸들러와 서비스는 저장소 함수를 부른다.
- 서버리스 환경이므로 연결은 Supabase **연결 풀러** 주소를 쓰고, 트랜잭션 풀러 모드에서는 prepared statement를 끈다(드라이버 설정은 구현 시 공식 문서 확인).

## 4. 저장하는 것과 안 하는 것
- 저장: 정규화된 입력, 생성기 주 버전, 생성 시각(`API-03`).
- 저장하지 않음: 결과물, 요청 IP, User-Agent, 그 밖의 개인 정보.
