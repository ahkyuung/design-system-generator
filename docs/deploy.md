# 배포 절차 (T11, 사람용)

사람이 위에서 아래로 따라 하는 명령·클릭 목록이다. 에이전트는 이 문서의 단계를 실행하지 않는다(원격 저장소, Supabase·Vercel 계정, 원격 DB는 사람만 다룬다, [safety.md](../agents/guides/safety.md)). 규칙의 정본은 [delivery.md](../agents/sensors/environment/delivery.md) §4·§5, [secrets.md](../agents/sensors/environment/secrets.md), [data.md](../agents/sensors/environment/data.md)이고, 이 문서는 그 규칙을 지키는 실행 순서다.

- 비밀 값(DB 비밀번호, 연결 문자열, 우회 값)은 이 문서·커밋·이슈·보고에 적지 않는다. 아래 `<...>`는 자리표시다.
- 각 단계 끝의 **확인**을 통과해야 다음 단계로 간다.
- Vercel·Supabase 화면 이름은 2026-12-17에 공식 문서로 확인한 것이다(§8). 화면이 바뀌었으면 문서를 따른다.

| 단계 | 내용 | 결과물 |
|---|---|---|
| §1 | GitHub 원격 생성, 첫 push | 원격 저장소 |
| §2 | Supabase 프로젝트, 연결 주소 | Preview용·Production용 DB 주소 |
| §3 | 마이그레이션 적용 | `design_systems` 테이블 |
| §4 | Vercel 프로젝트 연결, 환경변수 | Preview 주소 |
| §5 | GitHub Secrets | CI 이전 이름 검사 |
| §6 | 롤백 방법 | (장애 때) |
| §7 | Preview 점검표 | T11 완료 조건 기록 |

---

## §1. GitHub 원격 저장소와 첫 push

### 1-1. push 전 확인 (로컬)

```sh
git status                      # 작업 트리가 깨끗한지
git branch --show-current       # 지금 브랜치
yarn harness:check              # lint, typecheck, 하네스 테스트, 이전 이름 검사(name-guard), 문서 링크 …
yarn name-guard                 # 이전 이름 검사만 따로. .harness/forbidden-terms.local이 있어야 실제로 검사한다
git ls-files | grep -E '(^|/)\.env'                       # 나와도 되는 것: .env.e2e, apps/web/.env.example 두 개뿐
git grep -nE 'postgres(ql)?://[^:@/ ]+:[^@ ]+@' -- . ':!*.md' ':!*.test.ts' | grep -v 'postgres:postgres@'   # 출력이 없어야 한다(로컬 전용 계정과 테스트의 가짜 값만 허용)
git log --format='%an <%ae>' | sort -u                     # 저자가 본인 하나뿐인지
git log --format='%B' | grep -iE 'co-authored-by|generated with' # 출력이 없어야 한다(delivery.md §2)
```

**확인:** `yarn harness:check`가 `검증 통과`, name-guard가 "건너뜀"이 아니라 통과, 위 grep 세 줄이 기대대로.

### 1-2. 원격 생성과 push

1. GitHub에서 새 저장소를 만든다. **공개 범위(Private/Public)는 사람이 정한다**([delivery.md](../agents/sensors/environment/delivery.md) §5). README·.gitignore·라이선스 자동 생성은 끈다(로컬 히스토리와 충돌).
2. 로컬에서:

```sh
git remote add origin <저장소 주소>
git push -u origin main
git push -u origin chore/t11-deploy     # Preview 배포를 볼 브랜치
```

3. (권장) 저장소 Settings → Branches에서 `main` 보호 규칙: 직접 push 금지, `harness-ci`의 `harness-check`·`api-integration` 통과 필요. `e2e` 작업은 GitHub에서 아직 한 번도 돌려 보지 않았으므로 첫 실행 결과를 본 뒤 필수로 넣는다.

**확인:** GitHub 저장소 화면에 커밋 목록이 보이고, Actions 탭에 `harness-ci` 실행이 생긴다. (§5 Secrets 전이면 name-guard 단계는 "건너뜀" 경고로 통과한다.)

---

## §2. Supabase 프로젝트와 연결 주소

### 2-1. 프로젝트

- [data.md](../agents/sensors/environment/data.md) §1대로 **Preview용과 Production용을 나눈다**. Preview에서 화면으로 생성하면 Preview DB에 쓰인다. 프로젝트를 하나만 쓰면 Preview 생성이 운영 DB에 쓰기가 된다(그렇게 정했으면 §7의 생성은 운영 데이터 1행을 만든다는 뜻이다).
- 각 프로젝트 생성 시 DB 비밀번호를 새로 만들어 비밀번호 관리자에만 둔다.
- **Data API 끄기(권장):** 이 앱은 Postgres에 직접 붙고 Supabase REST(Data API)를 쓰지 않는다. `public` 스키마 테이블은 Data API로 노출될 수 있으므로 프로젝트의 Data API 설정에서 **Enable Data API**를 끈다([Hardening the Data API](https://supabase.com/docs/guides/database/hardening-data-api)). 끄면 자동 생성 REST 엔드포인트가 응답하지 않는다.

**확인:** 두 프로젝트가 대시보드에 있고, Data API 설정이 꺼져 있다.

### 2-2. 연결 주소 (프로젝트 화면 위쪽 **Connect** 버튼에서 복사)

| 쓰임 | 고를 주소 | 포트 | 사용자 | 어디에 넣나 |
|---|---|---|---|---|
| 앱 (`DATABASE_URL`) | Shared pooler, **Transaction** mode | 6543 | `postgres.<project-ref>` | Vercel 환경변수(§4) |
| 마이그레이션 (사람 터미널) | Direct connection. IPv6가 안 되는 네트워크면 Shared pooler **Session** mode | 5432 | Direct: `postgres` / Session: `postgres.<project-ref>` | §3에서 셸 변수로만 |

- 서버리스(Vercel 함수)는 짧은 연결을 많이 열므로 transaction mode를 쓴다. transaction mode의 공유 풀러는 prepared statement를 지원하지 않는다. 이 앱의 드라이버(`pg`)는 쿼리에 이름을 줄 때만 prepared statement를 만들고, 앱은 Drizzle `.prepare`를 쓰지 않으므로 그대로 동작한다([data.md](../agents/sensors/environment/data.md) §3, `apps/web/src/server/db/client.ts`).
- Direct connection은 IPv6 전용이다(IPv4 애드온이 없으면). 마이그레이션은 Supabase가 direct connection을 권장한다.
- 풀러 호스트는 리전으로 짐작해 만들 수 없다. 반드시 Connect 화면에서 복사한다.
- 출처: [Connecting to your database](https://supabase.com/docs/guides/database/connecting-to-postgres).

### 2-3. TLS (앱과 마이그레이션이 강제한다)

Supabase는 기본적으로 TLS 없는 연결도 받는다([SSL Enforcement](https://supabase.com/docs/guides/platform/ssl-enforcement)). 그래서 앱(`apps/web/src/server/db/poolConfig.ts`의 `toPoolConfig`)과 마이그레이션(`apps/web/drizzle.config.ts`)이 같은 규칙으로 원격 주소에 **인증서를 검증하는 TLS**를 요구한다. 규칙에 맞지 않으면 연결 전에 오류를 던지고, 메시지에는 주소·비밀번호가 나오지 않는다.

| 주소와 설정 | 결과 |
|---|---|
| 로컬 호스트(`localhost`, `127.0.0.1`, `::1`) | 그대로 연결 (TLS 없음 허용) |
| 원격 + TLS 설정 없음 | **거부** |
| 원격 + `?sslmode=require` / `verify-ca` / `verify-full` (또는 `?ssl=true`) | 그대로 연결. Node 기본 신뢰 저장소로 서버 인증서를 검증한다(이 저장소의 `pg-connection-string` 2.14는 세 값 모두 검증) |
| 원격 + `DATABASE_CA_CERT`(PEM) | 주소의 TLS 매개변수를 빼고 `ssl: { ca, rejectUnauthorized: true }`로 연결. 이 CA로만 검증한다 |
| 원격 + `sslmode=no-verify`·`disable`·`prefer`·`allow`, `ssl=0`·`false`, `uselibpqcompat`, `sslcert`·`sslkey`·`sslrootcert` | **거부** (CA가 있어도). 검증을 끄는 옵트인 환경변수는 없다 |
| 같은 매개변수가 여러 번(`sslmode=require&sslmode=disable`) | 하나라도 검증하지 않는 값이면 **거부** (pg는 마지막 값을 쓴다) |
| `?host=`·`?hostaddr=`·`?port=` 쿼리 매개변수 | **거부** (pg가 URL 호스트 대신 이 값으로 붙으므로 로컬 판단을 속일 수 있다) |

고를 것:
1. 먼저 주소 끝에 `?sslmode=verify-full`(또는 `require`)을 붙여 Preview에서 확인한다. 함수 로그에 인증서 오류(`self-signed certificate in certificate chain` 등)가 나오면 2로 간다.
2. Supabase 대시보드(Database Settings → SSL Configuration)에서 CA 인증서를 내려받아 Vercel 환경변수 `DATABASE_CA_CERT`에 PEM 내용 그대로 넣는다(여러 줄 그대로, 또는 줄바꿈을 `\n`으로). 주소의 `sslmode`는 있어도 없어도 된다.

- 마이그레이션(§3)도 같은 규칙이다. 셸에서 `DATABASE_URL`에 `sslmode`를 붙이거나 `DATABASE_CA_CERT`를 함께 export한다.
- Supabase 인증서가 Node 기본 신뢰 저장소로 검증되는지는 **확인 못 함**(실제 Supabase에 붙어 보지 않았다). 1이 실패하면 2를 쓴다.

**확인:** Preview용·Production용 각각 앱 주소(6543)와 마이그레이션 주소(5432)를 비밀번호 관리자에 적어 두었다. 저장소 안 파일에는 적지 않았다.

---

## §3. 마이그레이션 적용 (사람만)

`apps/web/drizzle.config.ts`는 원격 주소를 기본으로 거부한다(`apps/web/src/server/db/migrationTarget.ts`). 원격에 적용하려면 셋이 모두 필요하다.

1. `DATABASE_URL`: 마이그레이션 주소(§2-2)
2. `DSG_REMOTE_MIGRATE_TARGET`: 그 주소의 `사용자@호스트`를 **사람이 직접 입력**한 값. 다르면 거부한다(Preview·Production 프로젝트를 헷갈리는 실수를 막는다. 공유 풀러는 호스트가 같고 사용자 이름의 project-ref로 구분된다)
3. 터미널(TTY)에서 직접 실행. 파이프·에이전트·CI처럼 대화형이 아닌 실행은 거부한다

에이전트는 이 값을 설정하거나 이 명령을 실행하지 않는다([data.md](../agents/sensors/environment/data.md) §2). 가드는 실수를 막는 장치이고 규칙을 대신하지 않는다.

**Preview 프로젝트부터** 적용하고, Preview 점검(§7)이 끝난 뒤 Production에 같은 순서로 적용한다.

```sh
cd <저장소 경로>
git switch main && git pull                 # 적용할 마이그레이션이 main에 있는 상태에서
ls apps/web/drizzle/                         # 적용될 SQL 파일 확인 (지금은 0000_create_design_systems.sql)

# zsh: 입력이 화면·히스토리에 남지 않게 읽는다 (bash는 read -rsp '<안내>' DATABASE_URL)
read -rs 'DATABASE_URL?마이그레이션 주소: '; echo
export DATABASE_URL
export DSG_REMOTE_MIGRATE_TARGET='<사용자>@<호스트>'   # 예: Direct면 postgres@db.<project-ref>.supabase.co
# 주소에 ?sslmode=verify-full 이 없으면 CA를 함께 넘긴다(§2-3): export DATABASE_CA_CERT="$(cat <내려받은 CA 파일>)"
yarn workspace @dsg/web db:migrate
unset DATABASE_URL DSG_REMOTE_MIGRATE_TARGET DATABASE_CA_CERT
```

거부되면 메시지가 이유를 말한다(확인 값 없음 / 사용자@호스트 불일치 / 터미널 아님 / TLS 설정 없음·검증하지 않는 TLS). 메시지에는 호스트만 나오고 비밀번호·사용자 이름은 나오지 않는다.

**확인 (Supabase SQL Editor, 읽기만):**

```sql
select count(*) from drizzle.__drizzle_migrations;   -- 적용한 마이그레이션 수 (지금은 1)
select column_name, data_type from information_schema.columns where table_name = 'design_systems' order by ordinal_position;
-- id text, input jsonb, generator_major integer, created_at timestamp with time zone
```

**SQL Editor에 SQL을 붙여 실행하는 방법은 쓰지 않는다.** Drizzle의 적용 기록(`drizzle.__drizzle_migrations`)이 남지 않아 다음 `db:migrate`가 같은 파일을 다시 실행하려다 실패한다([drizzle-kit migrate](https://orm.drizzle.team/docs/drizzle-kit-migrate)).

---

## §4. Vercel 프로젝트 연결과 환경변수

### 4-1. 프로젝트 만들기 (대시보드 → Add New → Project → GitHub 저장소 Import)

| 설정 | 값 | 근거 |
|---|---|---|
| Root Directory | `apps/web` | [Monorepos](https://vercel.com/docs/monorepos) |
| Include files outside the root directory in the Build Step | **켜 둔다**(기본값) | `packages/core` 소스, 루트 `yarn.lock`·`.yarnrc.yml`·`.yarn/releases/`가 필요. [Configuring a Build § Root Directory](https://vercel.com/docs/builds/configure-a-build#root-directory) |
| Framework Preset | Next.js (자동 감지 확인) | `apps/web/package.json`에 `next`가 있다 |
| Build Command | 기본값(덮어쓰지 않음) | Next.js 프리셋은 `package.json`의 `build` 스크립트(`next build`)를 쓴다 |
| Install Command | 기본값(덮어쓰지 않음) | `apps/web/vercel.json`의 `installCommand: yarn install --immutable`가 적용된다(잠금 파일과 다르면 실패) |
| Output Directory | 기본값 | 프레임워크가 정한다 |
| Node.js Version | 24.x | `apps/web/package.json`의 `engines.node: 24.x`가 설정보다 우선한다. [Node.js versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions) |

- 빌드는 `next build`만 한다. `@dsg/core`의 `build`(`sync-checker --check` + 타입 검사)는 CI(`yarn build`)가 맡는다. 그래서 §1-2의 `main` 보호 규칙(CI 통과 필요)을 권장한다.

### 4-2. Yarn 4 쓰게 하기

`yarn.lock`만 보면 Vercel은 Yarn 1을 고른다([Package Managers § Using Yarn 2, 3, and 4](https://vercel.com/docs/package-managers#using-yarn-2-3-and-4)). 다음 중 하나로 Yarn 4.12.0을 쓰게 한다.

1. **(권장) Corepack:** 환경변수 `ENABLE_EXPERIMENTAL_COREPACK` = `1`을 Production·Preview에 추가한다. 루트 `package.json`의 `packageManager: yarn@4.12.0`을 읽는다.
2. 저장소에 이미 커밋된 릴리스(`.yarnrc.yml`의 `yarnPath: .yarn/releases/yarn-4.12.0.cjs`)를 Yarn 1이 읽어 실행하는 방법도 문서에 있다. 다만 Root Directory가 `apps/web`일 때 Yarn 1이 상위 폴더의 `.yarnrc.yml`을 찾는지는 **확인 못 함**.

### 4-3. 환경변수 (Settings → Environment Variables)

| 이름 | Production | Preview | 종류 |
|---|---|---|---|
| `DATABASE_URL` | 운영 프로젝트 앱 주소(6543, §2-2) + TLS(§2-3) | Preview 프로젝트 앱 주소(6543) + TLS | **Secret** |
| `DATABASE_CA_CERT` | (§2-3의 2를 고를 때만) Supabase CA PEM | 같음 | Config (공개 인증서) |
| `ALLOWED_ORIGINS` | `https://<운영 주소>` (쉼표로 여러 개) | **넣지 않는다** (아래) | Config |
| `NEXT_PUBLIC_SITE_URL` | `https://<운영 주소>` | **넣지 않는다** (아래) | Config |
| `ENABLE_EXPERIMENTAL_COREPACK` | `1` | `1` | Config |

- `<운영 주소>`는 Production 배포가 쓰는 도메인이다(사용자 도메인이 없으면 `<프로젝트>.vercel.app`). 화면이 보내는 생성 요청의 `Origin`도 이 주소이므로 `ALLOWED_ORIGINS`에 반드시 넣는다(API-08).
- **Preview 주소는 브랜치·배포마다 달라 미리 적을 수 없다.** 그래서 앱이 Preview에서만(`VERCEL_ENV=preview`) Vercel 시스템 환경변수로 채운다(`apps/web/src/server/env.ts`의 `toServerEnvInput`).
  - `NEXT_PUBLIC_SITE_URL`이 없으면 `https://<VERCEL_BRANCH_URL>`(없으면 `https://<VERCEL_URL>`)
  - `ALLOWED_ORIGINS`에는 `https://<VERCEL_BRANCH_URL>`, `https://<VERCEL_URL>`을 더한다(자기 화면의 생성 요청을 받기 위해서만)
  - Preview에 이 두 값을 직접 넣으면 그 값이 우선한다. 운영 주소를 Preview에 넣으면 Preview 화면의 레지스트리 주소가 운영을 가리키게 되므로 넣지 않는다.
  - `NEXT_PUBLIC_SITE_URL`은 빌드할 때 값이 있으면 Next.js가 빌드 결과에 박아 넣는다. 로컬에서 확인했다: `NEXT_PUBLIC_SITE_URL=http://localhost:3100`으로 빌드한 앱을 `…3200`으로 실행해도 레지스트리 주소가 `3100`이었고, 값 없이 빌드하면 실행 때 값을 썼다. 그래서 값을 바꾸면 반드시 다시 배포하고, Preview에는 넣지 않아야 실행 때 Preview 주소로 채워진다.
  - Production·로컬은 지금처럼 두 값을 직접 넣어야 하고, 없으면 요청이 `500`이다.
- Settings → Environment Variables의 **Enable access to System Environment Variables**가 켜져 있어야 `VERCEL_ENV`·`VERCEL_URL`·`VERCEL_BRANCH_URL`이 들어온다([System environment variables](https://vercel.com/docs/environment-variables/system-environment-variables)).
- 환경변수를 바꾸면 이미 만든 배포에는 적용되지 않는다. 다시 배포(Redeploy)한다([Environment variables](https://vercel.com/docs/environment-variables)).
- 로컬에서 Vercel 값이 필요하면 `vercel env pull .env.local`(사람). Development 환경에는 위 값을 넣지 않아도 된다(로컬은 `apps/web/.env.example`).

### 4-4. Deployment Protection

새 프로젝트는 팀 기본값을 따르며, Standard Protection이면 **Preview 주소는 로그인한 Vercel 사용자만** 열 수 있다(production 도메인은 공개). 브라우저로 여는 것은 문제없지만 `tools/preview-check.mjs`와 `npx shadcn add` 같은 CLI는 `401`·리다이렉트를 받는다([Deployment Protection](https://vercel.com/docs/deployment-protection)).

- 점검 스크립트용: Settings → Deployment Protection → **Protection Bypass for Automation**에서 값을 만들고, §7에서 셸 변수 `VERCEL_AUTOMATION_BYPASS_SECRET`로 넘긴다. 스크립트는 그 값을 baseUrl과 같은 출처에만 `x-vercel-protection-bypass` 헤더로 보내고 출력하지 않는다([Protection Bypass for Automation](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/protection-bypass-automation)).
- 보호를 끄는 것(Preview 공개)은 사람이 정한다. 끄지 않아도 T11 완료 조건은 §7로 확인할 수 있다.

### 4-5. 첫 배포 확인

**확인:**
- `chore/t11-deploy` 브랜치의 Preview 배포가 Ready다.
- 빌드 로그: 설치 단계가 Yarn 4 출력(`➤ YN0000:` 형식)이고 `yarn install v1.`이 아니다. Node 24.x로 빌드된다.
- 브라우저로 Preview 주소를 열면 생성기 화면이 보인다 → §7로 간다.

### 4-6. Production 공개 전 확인

- [ ] Production 공개 전 Vercel Firewall rate limit 규칙(POST /api/design-systems). 앱에는 요청 수 제한 코드가 없다(`API-09`, `SEC-03`). Firewall → Rules에서 경로 `/api/design-systems`, 메서드 `POST`에 IP별 요청 수 제한을 건다. 값(분당 몇 회)은 사람이 정한다.
- [ ] 보안 헤더 3종(`API-10`)이 Production 응답에 있다: `curl -sI https://<운영 주소>/ | grep -iE 'x-content-type-options|referrer-policy|content-security-policy'`

---

## §5. GitHub Secrets (Settings → Secrets and variables → Actions)

| 이름 | 쓰는 곳 | 없으면 |
|---|---|---|
| `FORBIDDEN_TERMS` | `harness-ci`의 `harness-check` 작업, 이전 이름 검사(`tools/name-guard.mjs`). 값은 `.harness/forbidden-terms.local` 내용(줄바꿈 구분) | 경고만 내고 검사를 건너뛴다 |
| `JEV_API_KEY` | `router-eval` 작업(수동 실행, 유료 호출) | 그 작업이 실패한다. 다른 작업은 영향 없음 |

- DB·Vercel 값은 GitHub에 넣지 않는다. CI는 Postgres 서비스 컨테이너(로컬 전용 계정)만 쓰고, 배포는 Vercel Git 연동이 한다.
- 등록은 웹 화면에서 하거나, 사람이 `gh secret set FORBIDDEN_TERMS < .harness/forbidden-terms.local`로 한다(값을 명령줄 인자로 쓰지 않는다).

**확인:** Actions에서 `harness-ci`를 다시 실행(또는 다음 push)했을 때 `harness-check` 작업 로그의 name-guard 단계에 "건너뜀" 경고가 없다.

---

## §6. 롤백

| 무엇 | 방법 | 주의 |
|---|---|---|
| 앱 (Production) | 프로젝트 Overview의 Production 배포 카드 → **Instant Rollback** → 되돌릴 배포 선택 → Confirm | Hobby는 직전 배포로만 된다. 롤백 뒤에는 production 도메인 자동 할당이 꺼져 새 push가 운영에 반영되지 않는다. 고친 배포를 **Manage → 승격(promote)** 해야 정상으로 돌아온다. 롤백은 환경변수를 바꾸지 않는다(그 배포가 빌드될 때 값). [Instant Rollback](https://vercel.com/docs/instant-rollback) |
| 코드 | 문제 커밋을 되돌리는 커밋을 브랜치에서 만들고 병합한다 | `push --force`·히스토리 재작성 금지([safety.md](../agents/guides/safety.md)) |
| 환경변수 | 값을 고치고 Redeploy | 이전 배포에는 적용되지 않는다 |
| DB 스키마 | 되돌리기 마이그레이션을 만들지 않는다. 앱만 롤백해도 되도록 스키마 변경은 추가형으로 한다 | 지우는 변경은 [data.md](../agents/sensors/environment/data.md) §2대로 영향을 적고 멈춘다. 백업·복구 범위는 Supabase 플랜마다 다르다(대시보드에서 확인) |
| 비밀 값 노출 | Supabase에서 DB 비밀번호 재설정 → Vercel `DATABASE_URL` 교체 → Redeploy. 우회 값이 새면 Deployment Protection에서 재생성 | 교체는 사람만([secrets.md](../agents/sensors/environment/secrets.md) §4) |

장애 대응 순서는 [monitoring.md](../agents/guides/monitoring.md) §4.

**확인:** 롤백 후 production 주소에 §7 점검을 다시 돌려 통과한다.

---

## §7. Preview 점검표 (DONE-04를 읽기 요청만으로)

생성(POST)은 DB 쓰기다. 스크립트는 생성하지 않는다. 사람이 화면에서 **한 번** 만든 ID를 넘긴다.

### 7-1. 사람이 브라우저에서

1. Preview 주소를 연다 → 생성기 화면이 보인다 (**T11 완료 조건 1**).
2. 색·이름을 넣고 생성한다(Preview DB에 1행이 생긴다). 결과 화면 주소 `/design-systems/<id>`에서 16자 ID를 복사한다.
3. 결과 화면의 설치 명령에 있는 레지스트리 주소가 Preview 주소로 시작하는지 본다.

### 7-2. 터미널에서 (GET만)

```sh
# Deployment Protection을 켜 둔 경우에만. 입력이 남지 않게 읽는다
read -rs 'VERCEL_AUTOMATION_BYPASS_SECRET?우회 값: '; echo; export VERCEL_AUTOMATION_BYPASS_SECRET

node tools/preview-check.mjs <Preview 주소> <id>

unset VERCEL_AUTOMATION_BYPASS_SECRET
```

`tools/preview-check.mjs`는 Node 내장 기능만 쓰고, 주소와 ID를 인자로 받아야만 동작한다. GET만 보내고 리다이렉트는 따라가지 않는다.

| # | 요청 (GET) | 기대 | 스펙 |
|---|---|---|---|
| 1 | `/` | `200`, `text/html`, `X-Powered-By` 없음 | T11 완료 조건 1 |
| 2 | `/design-systems/<id>` | `200` | DONE-05 공유 URL |
| 3 | `/api/design-systems/<id>` | `200`, `Access-Control-Allow-Origin: *`, 본문 `id`·`generatorVersion`·`input`·`report`·`files`·`registry` | API-04, API-08, DONE-04 ① 결과 |
| 4 | 조회 응답의 `registry.index` | `200`, `*`, `name`·`items` | API-05, DONE-04 ⑤ |
| 5 | 조회 응답의 `registry.items` 각 주소 | `200`, `*`, `name`·`type: registry:*`·`files` | API-05, DONE-04 ⑤, **T11 완료 조건 2** |
| 6 | `/api/design-systems/0000000000000000` | `404`, `error.code: NOT_FOUND`, `*` | DONE-04 ④ |
| 7 | `/registry/0000000000000000/registry.json` | `404`, `NOT_FOUND`, `*` | API-05 |
| 8 | `/api/design-systems/not-a-valid-id` | `400`, `INVALID_INPUT` | API-04, DONE-04 ③(읽기 쪽) |

- 마지막에 `npx shadcn@latest add <theme 주소>` 형식의 설치 명령을 출력한다. 5번이 통과하면 그 주소가 응답한다는 뜻이다(**T11 완료 조건 2**).
- 레지스트리 주소의 출처가 넘긴 Preview 주소와 다르면 `ℹ️`로 알린다(브랜치 URL과 배포 URL 차이면 정상. 운영 주소면 Preview에 `NEXT_PUBLIC_SITE_URL`을 넣은 것이다, §4-3).
- `401`이 나오면 Deployment Protection이다(§4-4).

### 7-3. 이 점검이 다루지 않는 것 (로컬·CI가 맡음)

| 항목 | 어디서 |
|---|---|
| DONE-04 ①② 생성 `201`, 키 순서만 다른 재요청 `200` 같은 ID | 통합 테스트 `yarn workspace @dsg/web test:integration` (로컬 DB) |
| DONE-04 ③ 생성 본문 검증 `400`과 `issues` | 통합 테스트 |
| 레지스트리 항목의 shadcn 스키마 전체 검증 | `E2E-REG-02`, `apps/web/src/test/shadcnRegistrySchema.test.ts` |
| 허용 목록 밖 출처의 생성 `403` | `E2E-REG-05` |

### 7-4. (선택) 실제 `npx shadcn add`

shadcn CLI는 우회 헤더를 붙일 수 없으므로 Preview 보호가 켜져 있으면 실패한다. 보호가 없는 주소(Production 승격 뒤의 운영 주소, 또는 사람이 보호를 끈 Preview)에서, 저장소 밖의 shadcn 프로젝트로 실행한다. 대상 프로젝트에 파일을 쓰는 명령이므로 버려도 되는 폴더에서 한다.

### 7-5. 기록

보고에 남길 것: Preview 주소(공개해도 되는 경우만), 점검한 ID, `preview-check.mjs` 출력 전체, 날짜, 커밋 SHA. 우회 값과 DB 주소는 남기지 않는다.

---

## §8. 근거 문서와 확인 못 한 것

확인한 공식 문서(2026-12-17 읽음):
- Vercel: [Monorepos](https://vercel.com/docs/monorepos), [Monorepos FAQ](https://vercel.com/docs/monorepos/monorepo-faq), [Configuring a Build](https://vercel.com/docs/builds/configure-a-build), [Package Managers](https://vercel.com/docs/package-managers), [Node.js versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions), [System environment variables](https://vercel.com/docs/environment-variables/system-environment-variables), [Environment variables](https://vercel.com/docs/environment-variables), [Deployment Protection](https://vercel.com/docs/deployment-protection), [Protection Bypass for Automation](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/protection-bypass-automation), [Instant Rollback](https://vercel.com/docs/instant-rollback)
- Supabase: [Connecting to your database](https://supabase.com/docs/guides/database/connecting-to-postgres), [SSL Enforcement](https://supabase.com/docs/guides/platform/ssl-enforcement), [Hardening the Data API](https://supabase.com/docs/guides/database/hardening-data-api)
- Drizzle: [Drizzle with Supabase](https://orm.drizzle.team/docs/connect-supabase), [drizzle-kit migrate](https://orm.drizzle.team/docs/drizzle-kit-migrate)

확인 못 함 (실제 계정·배포 없이 문서만 읽었다):
- Root Directory가 `apps/web`일 때 Vercel이 Node 버전을 어느 `package.json`의 `engines`에서 읽는지. `apps/web`이면 `24.x`, 저장소 루트(`>=24.2`)라면 문서 표대로 최신 26.x가 될 수 있다. 빌드 로그로 확인한다(§4-5).
- Corepack 없이 커밋된 `yarnPath`만으로 Yarn 4가 선택되는지(§4-2의 2).
- Supabase 인증서가 Node 기본 신뢰 저장소로 검증되는지(§2-3). 안 되면 `DATABASE_CA_CERT`를 쓴다.
- 연결 풀 값(`max` 3, 연결 대기 5초, 유휴 5초, [data.md](../agents/sensors/environment/data.md) §3)이 Supabase 공유 풀러·Vercel 함수 동시 실행에서 적절한지. 로컬 DB로만 확인했다.
- Vercel Firewall rate limit 규칙의 요금제별 한도(§4-6).
- Vercel이 새 프로젝트에 Standard Protection을 기본으로 거는지(팀 기본값에 따른다고만 문서에 있다).
- Supabase 무료 플랜의 프로젝트 수·백업 범위.
