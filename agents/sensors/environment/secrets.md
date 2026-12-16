# 키와 환경변수

## 1. 출처

| 출처 | 쓰는 곳 | 읽는 방법 |
|---|---|---|
| **GitHub Secrets** (저장소 Settings → Secrets and variables → Actions) | CI 작업: 이전 이름 검사(`FORBIDDEN_TERMS`, name-guard 단계에만), 수동 실행 `router-eval` 작업(`JEV_API_KEY`, 지금은 Jev 열을 건너뛰고 claude 판정만 잰다) | 워크플로에서 `${{ secrets.JEV_API_KEY }}` |
| **Vercel 환경변수** (프로젝트 Settings → Environment Variables) | 앱 런타임(Preview·Production), 로컬 개발 | 로컬: `vercel env pull .env.local` |
| 셸 환경변수 | 일시적으로 덮어쓸 때 | `export JEV_API_KEY=...` |

- GitHub Secrets는 저장만 되고 다시 읽을 수 없다. 로컬에서 키가 필요하면 Vercel 환경변수(Development 환경)에도 넣고 `vercel env pull`로 받는다.
- `.env.local`은 커밋하지 않는다(`.gitignore`). E2E용 `.env.e2e`는 비밀 값이 없으므로 커밋한다.

## 2. 키 목록

| 이름 | 용도 | 없을 때 |
|---|---|---|
| `JEV_API_KEY` | 라우터 훅의 판정 모델 | 판정 없이 기준표만 주입, 세션 모델이 판단 |
| `JEV_SEND_PROMPT` | (셸 환경변수만, 비밀 아님, 값 `1`) 라우터 훅이 요청 원문을 외부 판정 API로 보내는 것에 대한 명시적 동의. 키가 있어도 이 값이 `1`이 아니면 보내지 않는다 | 외부 호출 없이 기준표만 주입 |
| `DATABASE_URL` | 앱 DB 연결 (Supabase 연결 풀러, 로컬은 `localhost:54329`). 원격 주소는 `sslmode=require`/`verify-ca`/`verify-full`이거나 `DATABASE_CA_CERT`가 있어야 함 | 앱이 뜨지 않음. 원격인데 검증하는 TLS가 없으면 연결 전에 오류 |
| `DATABASE_CA_CERT` | (선택, 비밀 아님: 공개 CA 인증서) 원격 DB 서버 인증서를 검증할 CA PEM. 있으면 주소의 TLS 매개변수 대신 이 CA로 검증. 앱과 원격 마이그레이션이 같이 씀 | 주소의 `sslmode`로 Node 기본 신뢰 저장소 검증 |
| `ALLOWED_ORIGINS` | 생성 API 출처 제한 | 앱이 뜨지 않음. Vercel Preview에서는 배포 자신의 주소로 채움(아래) |
| `NEXT_PUBLIC_SITE_URL` | 레지스트리 URL | 앱이 뜨지 않음. Vercel Preview에서는 배포 자신의 주소로 채움(아래) |
| `PG_BIN` | (선택, 비밀 아님) `yarn db:start`가 쓸 Postgres 바이너리 폴더 | `PATH` → `/opt/homebrew/opt/postgresql@17/bin` 순서로 찾음 |
| `FORBIDDEN_TERMS` | (GitHub Secrets) CI의 이전 이름 검사 목록. 로컬은 `.harness/forbidden-terms.local` | 검사를 건너뛰고 경고만 냄 |
| `ENABLE_EXPERIMENTAL_COREPACK` | (Vercel, 비밀 아님, 값 `1`) 빌드가 루트 `packageManager`의 Yarn 4를 쓰게 함 | Vercel이 Yarn 1로 설치를 시도함 |
| `DSG_REMOTE_MIGRATE_TARGET` | (사람 셸에서만) 원격 마이그레이션 대상 확인 값 `사용자@호스트` | 원격 `db:migrate` 거부(정상 상태) |
| `VERCEL_AUTOMATION_BYPASS_SECRET` | (사람 셸에서만, 비밀) `tools/preview-check.mjs`가 보호된 Preview에 붙일 우회 값 | 보호된 Preview 점검이 `401` |

- 앱의 세 값(`DATABASE_URL`, `ALLOWED_ORIGINS`, `NEXT_PUBLIC_SITE_URL`)은 요청을 처리할 때 `apps/web/src/server/env.ts`가 검증한다. 없으면 요청이 `500`이 된다(빌드는 된다). `ALLOWED_ORIGINS` 항목은 http(s) 출처여야 하고(`file:`·`data:`처럼 출처가 `null`이 되는 값은 설정 오류), `NEXT_PUBLIC_SITE_URL`은 쿼리·해시·사용자 정보가 없는 http(s) 주소여야 한다(끝의 `/`는 뗀다).
- DB TLS 규칙 전체는 [docs/deploy.md](../../../docs/deploy.md) §2-3 표.
- Vercel Preview(`VERCEL_ENV=preview`)에서는 주소가 배포마다 달라 미리 적을 수 없으므로, `NEXT_PUBLIC_SITE_URL`이 없으면 `https://<VERCEL_BRANCH_URL>`(없으면 `<VERCEL_URL>`)을 쓰고 `ALLOWED_ORIGINS`에 두 주소를 더한다. Preview 환경에는 이 두 값을 등록하지 않는다. Production은 직접 등록한다([docs/deploy.md](../../../docs/deploy.md) §4-3).
- `NEXT_PUBLIC_SITE_URL`은 빌드 때 값이 있으면 빌드 결과에 고정된다(실행 때 바꿔도 반영되지 않음). 바꾸면 다시 빌드·배포한다.
- 예시 파일: `apps/web/.env.example`(로컬 DB 값, 비밀 없음, 커밋), 루트 `.env.e2e`(E2E, 비밀 없음, 커밋).

## 3. 훅이 `JEV_API_KEY`를 찾는 순서
1. 셸 환경변수
2. 저장소 루트 `.env.local` (Vercel에서 받은 값)
3. 없으면 claude 모드

키를 찾아도 셸에 `JEV_SEND_PROMPT=1`이 없으면 claude 모드다. 둘 다 있을 때 나가는 것: 사용자 요청 원문의 앞 4000자(보내기 전에 연결 문자열 사용자정보, `Bearer`·`sk-`·`ghp_`·`github_pat_`·`AKIA`·JWT 꼴 토큰, PEM 블록, `KEY=`·`TOKEN=`·`SECRET=`·`PASSWORD=` 값을 `[가림:종류]`로 바꾼다)와 키(`Authorization` 헤더). 받는 곳은 `api.typesafe.ai`이며 엔드포인트 형식은 공식 문서로 확인하지 못했다. 형식이 알려지지 않은 비밀은 가려지지 않으므로 요청에 비밀 값을 붙이지 않는다. 전체 표는 [.claude/jev/README.md](../../../.claude/jev/README.md) "무엇이 어디로 나가는가".

## 4. 규칙
- 키 값을 출력·로그·커밋·보고에 남기지 않는다. 훅 로그는 키 유무(`hasKey: true`)만 남긴다.
- 키가 노출됐다고 의심되면 작업을 멈추고 사용자에게 알린다. 교체(재발급)는 사람이 한다.
- 새 환경변수를 추가하면 이 표와 `.env.e2e`(필요 시)를 같은 커밋에서 고친다.
