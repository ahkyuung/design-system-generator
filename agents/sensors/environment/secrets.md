# 키와 환경변수

## 1. 출처

| 출처 | 쓰는 곳 | 읽는 방법 |
|---|---|---|
| **GitHub Secrets** (저장소 Settings → Secrets and variables → Actions) | CI 작업: Jev 비교 리포트, 유료 skill eval | 워크플로에서 `${{ secrets.JEV_API_KEY }}` |
| **Vercel 환경변수** (프로젝트 Settings → Environment Variables) | 앱 런타임(Preview·Production), 로컬 개발 | 로컬: `vercel env pull .env.local` |
| 셸 환경변수 | 일시적으로 덮어쓸 때 | `export JEV_API_KEY=...` |

- GitHub Secrets는 저장만 되고 다시 읽을 수 없다. 로컬에서 키가 필요하면 Vercel 환경변수(Development 환경)에도 넣고 `vercel env pull`로 받는다.
- `.env.local`은 커밋하지 않는다(`.gitignore`). E2E용 `.env.e2e`는 비밀 값이 없으므로 커밋한다.

## 2. 키 목록

| 이름 | 용도 | 없을 때 |
|---|---|---|
| `JEV_API_KEY` | 라우터 훅의 판정 모델 | 판정 없이 기준표만 주입, 세션 모델이 판단 |
| `DATABASE_URL` | 앱 DB 연결 (Supabase 연결 풀러, 로컬은 `localhost:54329`) | 앱이 뜨지 않음 |
| `ALLOWED_ORIGINS` | 생성 API 출처 제한 | 앱이 뜨지 않음 |
| `NEXT_PUBLIC_SITE_URL` | 레지스트리 URL | 앱이 뜨지 않음 |
| `PG_BIN` | (선택, 비밀 아님) `yarn db:start`가 쓸 Postgres 바이너리 폴더 | `PATH` → `/opt/homebrew/opt/postgresql@17/bin` 순서로 찾음 |

- 앱의 세 값(`DATABASE_URL`, `ALLOWED_ORIGINS`, `NEXT_PUBLIC_SITE_URL`)은 요청을 처리할 때 `apps/web/src/server/env.ts`가 검증한다. 없으면 요청이 `500`이 된다(빌드는 된다).
- 예시 파일: `apps/web/.env.example`(로컬 DB 값, 비밀 없음, 커밋), 루트 `.env.e2e`(E2E, 비밀 없음, 커밋).

## 3. 훅이 `JEV_API_KEY`를 찾는 순서
1. 셸 환경변수
2. 저장소 루트 `.env.local` (Vercel에서 받은 값)
3. 없으면 claude 모드

## 4. 규칙
- 키 값을 출력·로그·커밋·보고에 남기지 않는다. 훅 로그는 키 유무(`hasKey: true`)만 남긴다.
- 키가 노출됐다고 의심되면 작업을 멈추고 사용자에게 알린다. 교체(재발급)는 사람이 한다.
- 새 환경변수를 추가하면 이 표와 `.env.e2e`(필요 시)를 같은 커밋에서 고친다.
