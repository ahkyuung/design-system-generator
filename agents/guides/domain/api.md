# API와 레지스트리 (API)

생성 요청을 받아 입력을 저장하고, 결과물과 shadcn 레지스트리 항목을 돌려준다. Next.js 라우트 핸들러로 만든다. 구현 위치: `apps/web/src/app/api/`, `apps/web/src/app/registry/`, 서버 전용 모듈 `apps/web/src/server/`.

## API-01. 생성

`POST /api/design-systems`

요청 본문: `INPUT` 스키마 (`brandColor`, `name`, `domain?`, `priceConvention?`, `radius?`)

| 상황 | 상태 코드 | 본문 |
|---|---|---|
| 새로 저장됨 | `201` | `IDesignSystemResponse` |
| 같은 ID가 이미 있음 | `200` | `IDesignSystemResponse` (같은 내용) |
| 검증 실패 | `400` | `IErrorResponse` (`API-07`) |

```ts
interface IDesignSystemResponse {
  id: string
  generatorVersion: string
  input: INormalizedInput
  report: IContrastReport
  files: IGeneratedFile[]
  registry: { index: string; items: Record<string, string> } // 레지스트리 URL
}
```

## API-02. ID (`P-02`)

- ID = `sha256(정규화된 입력의 정렬된 JSON + "|" + 생성기 주 버전)`의 앞 16자(16진수 소문자).
- **정렬된 JSON**: 객체 키를 재귀적으로 사전순 정렬한 뒤 공백 없이 직렬화. 키 순서가 달라도 같은 ID가 나와야 한다(테스트).
- 생성기 주 버전이 바뀌면(결과물이 달라지는 변경) ID도 바뀐다. 부/수 버전 변경은 결과물 형식이 같아야 한다.
- 주 버전을 올리는 의무는 첫 운영 배포(T11) 뒤부터 적용한다. 올리는 목적은 이미 저장된 ID가 예전 결과물을 가리키지 않게 하는 것인데, 그 전에는 저장된 ID가 없다. 첫 운영 배포 전에는 결과물이 달라져도 `1`에 둔다.
- 해시 계산은 `packages/core`의 순수 함수로 둔다(`createDesignSystemId`, `packages/core/src/designSystemId.ts`). Node `crypto`와 Web Crypto 양쪽에서 같은 값이 나와야 하므로, core는 해시 함수를 주입받는다. 서버는 Node `crypto`의 SHA-256을 넘긴다(`apps/web/src/server/hash.ts`).

## API-03. 저장 (Supabase Postgres + Drizzle)

테이블 `design_systems`:

| 컬럼 | 타입 | 제약 |
|---|---|---|
| `id` | `text` | PK, 16자 |
| `input` | `jsonb` | not null, 정규화된 입력 |
| `generator_major` | `integer` | not null |
| `created_at` | `timestamptz` | not null, 기본 `now()` |

- 결과물(`files`, `report`)은 저장하지 않는다. 조회할 때 `generate(input)`으로 다시 만든다(`P-02`).
- 저장은 `insert ... on conflict (id) do nothing`. 충돌이면 `200`, 아니면 `201`.
- 개인정보를 저장하지 않는다(입력에 개인 식별 정보가 없음). 요청 IP, User-Agent도 저장하지 않는다.
- DB 접근은 `apps/web/src/server/db/`와 `apps/web/src/server/repositories/`에만 둔다. 라우트 핸들러가 Drizzle을 직접 부르지 않고 저장소 함수(`findDesignSystem`, `saveDesignSystem`)를 거친다.
- `id`에는 형식 검사 제약(`^[0-9a-f]{16}$`)을 둔다. 마이그레이션 SQL은 `apps/web/drizzle/`.

## API-04. 조회

`GET /api/design-systems/:id`

| 상황 | 상태 코드 |
|---|---|
| 있음 | `200`, `IDesignSystemResponse` |
| 없음 | `404` |
| `id` 형식이 아님(16자 16진수) | `400` |

저장된 `generator_major`가 현재 주 버전과 다르면 `409`와 함께 "이 디자인 시스템은 이전 생성기 버전으로 만들어졌습니다. 같은 입력으로 다시 생성하세요"를 돌려준다. v0.1에는 이전 버전 생성기를 유지하지 않는다. 레지스트리(`GET /registry/:id/:item`)도 같은 경우 같은 `409`다. 화면(`/design-systems/<id>`)은 오류 화면 대신 이 문구와 저장된 입력을 보여준다(`WEB-02`).

## API-05. shadcn 레지스트리

| 경로 | 내용 |
|---|---|
| `GET /registry/:id/registry.json` | 레지스트리 인덱스 (이 ID의 항목 목록) |
| `GET /registry/:id/theme.json` | 테마 항목: `cssVars`(light/dark/theme) + `theme.css` |
| `GET /registry/:id/rules.json` | 규칙 항목: `AGENTS.md`, `DESIGN.md`, `design-rules.json`, `scripts/check-design-rules.mjs` |
| `GET /registry/:id/status-badge.json` | 컴포넌트 항목 (finance) |
| `GET /registry/:id/price-text.json` | 컴포넌트 항목 (finance) |

- 사용 예: `npx shadcn@latest add https://<배포 주소>/registry/<id>/theme.json`
- 항목 이름은 `<name>-theme`, `<name>-rules`, `<name>-status-badge`, `<name>-price-text` 형식(`INPUT-02`의 `name` 접두사).
- 도메인에 없는 항목(general의 `status-badge.json`, `price-text.json`)과 모르는 이름은 `404 NOT_FOUND`.
- 파일 항목의 `target`은 대상 프로젝트 루트 기준 `~/<OUT-01 경로>`다(공식 문서: `~`는 프로젝트 루트). 모든 결과물 파일은 정확히 한 항목에 들어가고 내용은 조회 API의 `files`와 같다.

| 항목 | `type` | 내용 |
|---|---|---|
| 테마 | `registry:theme` | `cssVars.light`(`:root`, `radius` 포함), `cssVars.dark`(`.dark`), `cssVars.theme`(`@theme inline`의 `color-*`, `radius-*`) — `theme.css`와 같은 값. 파일 `theme.css`(`registry:file`) |
| 규칙 | `registry:item` | `AGENTS.md`, `DESIGN.md`, `design-rules.json`, `scripts/check-design-rules.mjs` (모두 `registry:file`) |
| 컴포넌트 (finance) | `registry:component` | 파일 하나(`registry:component`). `registryDependencies`: `utils`(`cn`)와 이 디자인 시스템의 테마 항목 URL(토큰이 있어야 동작). StatusBadge는 `dependencies`에 `class-variance-authority` |
| 인덱스 | (`registry.json` 스키마) | `name`(입력 이름), `homepage`(`/registry/<id>`), `items`: 위 항목에서 `$schema`와 파일 내용을 뺀 것 |

## API-06. 레지스트리 스키마

- 항목 형식은 **shadcn 공식 레지스트리 항목 스키마**를 따른다. 출처: [registry-item.json 문서](https://ui.shadcn.com/docs/registry/registry-item-json), [registry.json 문서](https://ui.shadcn.com/docs/registry/registry-json), 스키마 `https://ui.shadcn.com/schema/registry-item.json`, `https://ui.shadcn.com/schema/registry.json`.
- 스키마 JSON 파일을 테스트 fixture로 저장해 두고 오프라인으로 검증한다(네트워크 없이 테스트가 돌아야 함). 위치: `apps/web/src/test/__fixtures__/`(받은 날짜·출처는 같은 폴더의 `shadcnSchemas.ts`). 검증기는 라이브러리 없이 필요한 키워드만 다루는 `apps/web/src/test/jsonSchema.ts`이고, 모르는 키워드를 만나면 던진다.
- 레지스트리 항목 변환은 `packages/core`의 순수 함수(`toRegistryItems(result, baseUrl)`)로 두고 단위 테스트한다.

## API-07. 오류 형식

```ts
interface IErrorResponse {
  error: {
    code: 'INVALID_INPUT' | 'NOT_FOUND' | 'GENERATOR_VERSION_MISMATCH' | 'PAYLOAD_TOO_LARGE' | 'FORBIDDEN_ORIGIN' | 'INTERNAL'
    message: string
    issues?: { path: string; message: string }[] // INVALID_INPUT일 때 zod 오류를 변환
  }
}
```

- `500`일 때 내부 오류 내용(스택, SQL)을 응답에 넣지 않는다.
- 상태 코드: `INVALID_INPUT` 400(본문이 JSON이 아님, 입력 검증 실패, 경로 `id` 형식 오류), `FORBIDDEN_ORIGIN` 403(`API-08`), `NOT_FOUND` 404, `GENERATOR_VERSION_MISMATCH` 409, `PAYLOAD_TOO_LARGE` 413, `INTERNAL` 500.
- 타입은 `apps/web/src/lib/api/designSystem.interface.ts`, 변환은 `apps/web/src/server/http/apiError.ts`(`ApiError`, `toErrorResponse`).

## API-08. 출처 제한 (CORS)

- `POST /api/design-systems`: 허용 출처 목록(`ALLOWED_ORIGINS` 환경변수, 쉼표 구분. Vercel Preview에서는 그 배포 자신의 `https://<VERCEL_BRANCH_URL>`, `https://<VERCEL_URL>`이 더해진다)에 있는 브라우저 요청만 받는다. `Origin` 헤더가 목록에 없으면 `403 FORBIDDEN_ORIGIN`. `Origin`이 없는 서버 간 요청은 허용한다. 같은 출처의 화면도 `POST`에 `Origin`을 붙이므로 사이트 자신의 출처를 목록에 넣는다.
- 허용 출처에는 `Access-Control-Allow-Origin: <그 출처>`와 `Vary: Origin`을 붙이고(오류 응답 포함), 교차 출처 preflight(`OPTIONS`)에 `204`로 답한다. 목록 밖 출처의 preflight는 `403`.
- `GET /api/design-systems/:id`, `GET /registry/**`: 누구나 읽을 수 있다(`Access-Control-Allow-Origin: *`). 레지스트리는 CLI가 가져가야 하므로 공개다.
- 테스트: 허용 목록 밖 출처의 `POST` → `403`.

## API-09. 요청 제한

- 요청 본문 최대 2KB(2048바이트). 넘으면 `413`(`PAYLOAD_TOO_LARGE`). JSON 파싱 전에 검사한다: `Content-Length`가 넘으면 본문을 읽지 않고, 헤더가 없어도 읽은 바이트가 넘는 순간 멈춘다.
- v0.1은 인증과 요청 수 제한이 없다. 코드로 제한하지 않고, Production 공개 전에 Vercel Firewall에 `POST /api/design-systems` 요청 수 제한 규칙을 건다(`docs/deploy.md` §4 확인 항목). [README "한계"](../../../README.md#한계)에 적는다.

## API-10. 보안 헤더

- 모든 경로(화면, API, 레지스트리)의 응답에 붙인다(`apps/web/next.config.ts` `headers()`): `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Content-Security-Policy: frame-ancestors 'none'`(다른 사이트가 화면을 iframe에 넣지 못하게 한다).
- 전체 CSP(`script-src` 등)는 v0.1 범위 밖이다. 이유는 [security-audit.md](../security-audit.md)에 적는다.
- `API-08`의 CORS 헤더와 이름이 겹치지 않는다. 사전 요청(`OPTIONS`) 응답에도 함께 붙는다.

## 환경변수

| 이름 | 쓰임 | 출처 |
|---|---|---|
| `DATABASE_URL` | Drizzle 연결 (Supabase 연결 풀러 주소). 원격 주소는 검증하는 TLS 설정이 있어야 한다(`docs/deploy.md` §2-3) | Vercel 환경변수 |
| `DATABASE_CA_CERT` | (선택) 원격 DB 서버 인증서를 검증할 CA PEM. 있으면 이 CA로만 검증한다 | Vercel 환경변수 |
| `ALLOWED_ORIGINS` | `API-08` | Vercel 환경변수 |
| `NEXT_PUBLIC_SITE_URL` | 레지스트리 URL 생성 | Vercel 환경변수 (Preview는 등록하지 않고 배포 주소로 채움, `toServerEnvInput`) |

로컬은 `vercel env pull .env.local`로 받거나, 로컬 DB만 쓸 때는 `apps/web/.env.example`을 `apps/web/.env.local`로 복사한다. 서버는 이 값들을 `apps/web/src/server/env.ts`에서 요청을 처리할 때 검증한다(빌드 때는 없어도 된다). E2E와 통합 테스트는 원격 DB를 쓰지 않는다(`agents/sensors/environment/data.md`).

## 테스트 기준 (DONE-04)
`README.md`의 DONE-04 시나리오 5개 + ID 키 순서 무관 + CORS 거절 + 본문 크기 제한.

| 무엇 | 어디 | 명령 |
|---|---|---|
| DONE-04 시나리오 1~5, 409(조회·레지스트리·화면 데이터), 허용 출처 저장, 저장 열 | `apps/web/src/app/**/route.integration.test.ts`, `apps/web/src/server/services/*.integration.test.ts` (로컬 DB) | `yarn db:start && yarn workspace @dsg/web test:integration` |
| ID 규칙·키 순서 무관 | `packages/core/src/designSystemId.test.ts`, `apps/web/src/server/hash.test.ts` | `yarn test` |
| 출처 거절, 2KB, 오류 형식, 500에 내부 내용 없음 | `apps/web/src/app/**/route.test.ts`, `apps/web/src/server/http/*.test.ts` | `yarn test` |
| 레지스트리 항목 스키마 (오프라인) | `packages/core/src/registry/registry.test.ts`, `apps/web/src/test/shadcnRegistrySchema.test.ts` | `yarn test` |

## E2E 시나리오

작성 규칙: [e2e-registry.md](../../sensors/test-authoring/e2e-registry.md). 스펙 헤더 `covers:`에 아래 스펙 ID를 적는다.

| ID | 조건/행동 → 기대 결과 | 다루는 스펙 ID | 폴더 |
|---|---|---|---|
| `E2E-REG-01` | 레지스트리 인덱스 조회 → `200`, 도메인에 맞는 항목 목록 | API-05 | `e2e/registry/` |
| `E2E-REG-02` | 각 레지스트리 항목 → 보관한 shadcn 항목 스키마 통과 | API-06, DONE-04 | `e2e/registry/` |
| `E2E-REG-03` | 레지스트리 항목 파일 내용 = 조회 API 응답의 같은 파일 내용 | API-05, P-01 | `e2e/registry/` |
| `E2E-REG-04` | 조회·레지스트리 응답에 `Access-Control-Allow-Origin: *` | API-08 | `e2e/registry/` |
| `E2E-REG-05` | 허용 목록 밖 출처로 생성 요청 → `403`, 허용 출처 → `201`/`200` | API-08 | `e2e/registry/` |
| `E2E-REG-06` | 화면·조회 API·레지스트리·생성 API 사전 요청 응답 → `API-10` 보안 헤더 3종이 있고 `API-08` CORS 헤더도 그대로 | API-10, API-08 | `e2e/registry/` |

상태 코드·오류 형식·ID 규칙(`DONE-04` 시나리오 1~4)은 E2E가 아니라 API 통합 테스트(Vitest + 로컬 DB)로 검증한다.
