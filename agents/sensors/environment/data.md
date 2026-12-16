# 데이터와 DB

> 활성 조건: 앱 생성 후.

## 1. 환경

| 환경 | DB | 누가 쓰나 |
|---|---|---|
| 로컬 개발 | 로컬 Postgres 클러스터의 `dsg_dev` (`yarn db:start`, `localhost:54329`) | 개발자, 에이전트 |
| 통합 테스트·E2E | 같은 클러스터에 실행마다 새로 만들고 지우는 DB (통합: `dsg_test_<난수>`, E2E: [e2e-data.md](../test-authoring/e2e-data.md)) | 테스트 |
| Preview | Supabase (미리보기 프로젝트 또는 브랜치) | Vercel Preview 배포 |
| Production | Supabase 운영 프로젝트 | Vercel Production 배포 |

에이전트는 로컬 두 줄만 쓴다. Supabase는 MCP로 **읽기만** 한다(스키마 확인, 행 수 확인).

### 로컬 Postgres 실행

- 클러스터는 하나다. 포트 **54329**, `listen_addresses=localhost`, 계정 `postgres`/`postgres`(로컬 전용 값, 비밀 아님). 데이터 폴더는 `.harness/pg/data`(gitignore).
- `yarn db:start` / `yarn db:stop` / `yarn db:status` (`tools/local-db.mjs`, Node 내장 모듈만). `start`는 데이터 폴더가 없으면 `initdb`부터 하고, `dsg_dev`가 없으면 만든다. 개발 DB 스키마 적용은 `yarn workspace @dsg/web db:migrate`.
- Postgres 바이너리는 `PG_BIN` 환경변수 → `PATH` → `/opt/homebrew/opt/postgresql@17/bin` 순서로 찾는다. 설치는 사람이 한다(스크립트가 설치하지 않는다).
- Docker를 쓰면 루트 `docker-compose.yml`(`docker compose up -d db`)이 같은 포트·계정으로 띄운다. 이 저장소 작업 환경에는 Docker가 없어 실행을 검증하지 못했다.
- 통합 테스트(`yarn workspace @dsg/web test:integration`)는 실행마다 `dsg_test_<난수>` DB를 만들고 마이그레이션을 적용한 뒤, 끝나면 지운다. 관리용 주소는 `DATABASE_URL`(CI의 Postgres 서비스) 또는 `postgres://postgres:postgres@localhost:54329/postgres`다. 호스트가 `localhost`, `127.0.0.1`, `::1`이 아니면 시작 전에 거부한다.
- `drizzle.config.ts`도 원격 주소를 거부한다(`apps/web/src/server/db/migrationTarget.ts`). `db:migrate`는 로컬에만 쓴다(§2). 사람이 원격에 적용할 때만 확인 값 `DSG_REMOTE_MIGRATE_TARGET`(`사용자@호스트`)과 터미널 실행이 함께 있어야 통과한다.

## 2. 스키마와 마이그레이션 (Drizzle)

- 스키마 정의: `apps/web/src/server/db/schema.ts` 한 곳.
- 변경 절차: 스키마 수정 → `yarn workspace @dsg/web db:generate`로 마이그레이션 SQL 생성(`apps/web/drizzle/`) → 생성된 SQL을 읽고 확인 → 로컬에 적용(`db:migrate`) → 테스트 → 커밋.
- 생성된 마이그레이션 파일은 손으로 고치지 않는다. 잘못됐으면 스키마를 고치고 다시 생성한다.
- 데이터를 지우거나 컬럼을 없애는 변경은 커밋 본문과 보고에 영향(몇 행, 되돌리는 법)을 적고 멈춘다.
- **원격(Preview·Production) 적용은 사람이 한다.** 에이전트는 `drizzle-kit push`·`migrate`를 원격 주소로 실행하지 않고, `DSG_REMOTE_MIGRATE_TARGET`을 설정하지 않는다. 사람의 절차는 [docs/deploy.md](../../../docs/deploy.md) §3(Preview 먼저, `drizzle.__drizzle_migrations` 기록이 남도록 `db:migrate`로 적용, SQL Editor 붙여넣기 금지).

## 3. 접근 계층

- Drizzle 호출은 `apps/web/src/server/repositories/`에만 있다. 라우트 핸들러와 서비스는 저장소 함수를 부른다.
- 서버리스 환경이므로 연결은 Supabase **연결 풀러** 주소(transaction mode, 포트 6543)를 쓴다. 트랜잭션 풀러 모드에서는 prepared statement를 쓸 수 없다. 드라이버는 `pg`(node-postgres, `drizzle-orm/node-postgres`)이고, node-postgres는 쿼리에 이름(`name`)을 줄 때만 prepared statement를 만든다. Drizzle은 `.prepare(name)`을 부를 때만 이름을 주므로 앱에서 `.prepare`를 쓰지 않는다([node-postgres 문서](https://node-postgres.com/features/queries#prepared-statements), `apps/web/src/server/db/client.ts`).

## 4. 저장하는 것과 안 하는 것
- 저장: 정규화된 입력, 생성기 주 버전, 생성 시각(`API-03`).
- 저장하지 않음: 결과물, 요청 IP, User-Agent, 그 밖의 개인 정보.
