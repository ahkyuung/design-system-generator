# E2E 데이터와 실행 환경

## 1. DB: 실행마다 버리는 로컬 Postgres

- E2E는 **로컬 Postgres**(`yarn db:start`, `localhost:54329`)만 쓴다. 실행 방법은 [data.md](../environment/data.md) §1. Supabase(미리보기·운영)에 연결하지 않는다.
- 전체 실행(`globalSetup`)마다 새 데이터베이스 `dsg_e2e_<타임스탬프>`를 만들고 Drizzle 마이그레이션을 적용한다. 끝나면(`globalTeardown`) 지운다. 이전 실행의 데이터가 남지 않는다.
- 앱 서버(`webServer`)는 이 데이터베이스 주소를 `DATABASE_URL`로 받아 뜬다.
- 구현: DB 이름은 `playwright.config.ts`가 처음 읽힐 때 `e2e/_support/env.ts`가 정해 `E2E_DATABASE_NAME`에 둔다(워커·앱 서버가 물려받는다). Playwright는 `webServer`를 `globalSetup`보다 먼저 띄우므로, 앱의 준비 확인 주소(`/`)는 DB를 쓰지 않고, 첫 테스트 전에 `e2e/_support/globalSetup.ts`가 DB를 만든다. 만들기·마이그레이션·지우기는 통합 테스트와 같은 `apps/web/src/test/testDatabase.ts`를 쓴다.

### 원격 DB 거부 (실행 전 차단)
`globalSetup`은 `DATABASE_URL`의 호스트가 `localhost`, `127.0.0.1`, `::1` 중 하나가 아니면 **즉시 실패**한다. 호스트는 pg가 실제로 붙는 대상으로 판단하며, `host`·`hostaddr`·`port` 쿼리 매개변수가 있는 주소는 로컬로 보지 않는다(`?host=`로 URL 호스트를 바꾸는 우회 차단, `apps/web/src/lib/databaseTarget.ts`). 메시지: `E2E는 로컬 DB만 사용합니다. 현재 호스트: <host>`(읽을 수 없으면 `(접속 대상을 읽을 수 없음)`). `.env.local`(Vercel에서 받은 값)이 섞여 들어오는 것을 막기 위해, E2E 설정은 `.env.local`을 읽지 않고 `.env.e2e`만 읽는다.

## 2. 데이터 준비: 자기가 만든 데이터만

- 테스트가 필요한 디자인 시스템은 **그 테스트 안에서** 만든다. 다른 테스트가 만든 데이터를 찾아 쓰지 않는다.
- 만드는 방법은 둘이다.
  1. 화면 흐름 자체가 검증 대상이면: 화면에서 입력해 생성
  2. 준비 단계일 뿐이면: 픽스처 `createDesignSystem(input)` — API를 직접 호출해 ID를 받는다(화면을 거치지 않아 빠르다)
- **이름 충돌 방지**: ID는 입력의 해시라서(`API-02`) 같은 입력이면 같은 ID다. 병렬 테스트가 서로의 데이터를 건드리지 않도록 픽스처가 이름에 워커·테스트 고유 값을 붙인다: `e2e-w<workerIndex>-<짧은 해시>`. 테스트에서 이름을 하드코딩하지 않는다.
- 예외: "같은 입력 → 같은 ID" 자체를 검증하는 테스트는 고유 이름 하나를 만들어 그 안에서 두 번 요청한다.
- 예외: API로 만들 수 없는 행(이전 생성기 주 버전으로 저장된 행, `E2E-GEN-16`)은 `e2e/_support/db.ts`의 `insertDesignSystemRow`로 그 테스트의 E2E DB에 직접 넣는다. 이름은 `uniqueName()`, ID는 그 이름에서 만든 16자 값이라 다른 테스트와 겹치지 않는다. 로컬 DB 가드를 같이 거친다.

## 3. 정리

- 데이터베이스를 실행마다 버리므로 테스트별 삭제는 하지 않는다.
- 테스트가 브라우저 저장소(localStorage, 쿠키)를 쓰면 Playwright 컨텍스트 격리에 맡긴다. 저장 상태 파일(`storageState`)은 v0.1에 쓰지 않는다(로그인 없음).

## 4. 외부 네트워크 차단

- 공용 `page` 픽스처가 `baseURL` 밖으로 나가는 요청을 모두 막고 목록에 남긴다. 막힌 요청이 있으면 테스트를 실패 처리한다(의도치 않은 외부 의존을 드러내기 위해).
- 글꼴·이미지 같은 외부 자원이 필요해지면 저장소 안에 두고 로컬에서 제공한다.
- 외부 API 모킹 정책은 `agents/sensors/environment/mocking.md`를 따른다(v0.1 제품에는 외부 API 호출이 없다).

## 5. 클립보드

- 복사 검증이 필요한 스펙만 컨텍스트에 `permissions: ['clipboard-read', 'clipboard-write']`를 준다(파일 단위 `test.use`).
- 클립보드 내용은 `page.evaluate(() => navigator.clipboard.readText())`로 읽고, 기대값은 API 응답의 파일 내용과 비교한다(`e2e-common.md` §6 기대값 출처 3).

## 6. 시간과 무작위성

- 제품은 결정적이다(`P-01`). 테스트가 시간·난수에 의존할 이유가 없다. 필요해 보이면 설계를 먼저 의심한다.
- 픽스처의 고유 이름 생성만 예외이며, 그 값은 단언에 쓰지 않는다.

## 7. 환경변수 (`.env.e2e`, 커밋함)

| 이름 | 값 |
|---|---|
| `DATABASE_URL` | `postgres://postgres:postgres@localhost:54329/<globalSetup이 채움>` |
| `ALLOWED_ORIGINS` | `http://localhost:3100` |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3100` |

비밀 값이 없으므로 커밋한다. 포트 54329, 3100은 개발 서버와 겹치지 않게 고른 값이다.
