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
- 해시 계산은 `packages/core`의 순수 함수로 둔다(`createDesignSystemId`). Node `crypto`와 Web Crypto 양쪽에서 같은 값이 나와야 하므로, core는 해시 함수를 주입받는다.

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
- DB 접근은 `apps/web/src/server/db/`에만 둔다. 라우트 핸들러가 Drizzle을 직접 부르지 않고 저장소 함수(`findDesignSystem`, `saveDesignSystem`)를 거친다.

## API-04. 조회

`GET /api/design-systems/:id`

| 상황 | 상태 코드 |
|---|---|
| 있음 | `200`, `IDesignSystemResponse` |
| 없음 | `404` |
| `id` 형식이 아님(16자 16진수) | `400` |

저장된 `generator_major`가 현재 주 버전과 다르면 `409`와 함께 "이 디자인 시스템은 이전 생성기 버전으로 만들어졌습니다. 같은 입력으로 다시 생성하세요"를 돌려준다. v0.1에는 이전 버전 생성기를 유지하지 않는다.

## API-05. shadcn 레지스트리

| 경로 | 내용 |
|---|---|
| `GET /registry/:id/registry.json` | 레지스트리 인덱스 (이 ID의 항목 목록) |
| `GET /registry/:id/theme.json` | 테마 항목: `cssVars`(light/dark/theme) + `theme.css` |
| `GET /registry/:id/rules.json` | 규칙 항목: `AGENTS.md`, `DESIGN.md`, `design-rules.json`, `scripts/check-design-rules.mjs` |
| `GET /registry/:id/status-badge.json` | 컴포넌트 항목 (finance) |
| `GET /registry/:id/price-text.json` | 컴포넌트 항목 (finance) |

- 사용 예: `npx shadcn@latest add https://<배포 주소>/registry/<id>/theme.json`
- 항목 이름은 `<name>-theme`, `<name>-rules` 형식(`INPUT-02`의 `name` 접두사).
- 컴포넌트 항목은 `registryDependencies`에 필요한 shadcn 기본 항목을 적는다(예: 없음, `cn`만 사용).

## API-06. 레지스트리 스키마

- 항목 형식은 **shadcn 공식 레지스트리 항목 스키마**를 따른다. 구현할 때 공식 문서에서 스키마와 항목 타입(`registry:theme`, `registry:component`, `registry:file` 등)을 확인하고 URL을 주석으로 남긴다.
- 스키마 JSON 파일을 테스트 fixture로 저장해 두고 오프라인으로 검증한다(네트워크 없이 테스트가 돌아야 함).
- 레지스트리 항목 변환은 `packages/core`의 순수 함수(`toRegistryItems(result, baseUrl)`)로 두고 단위 테스트한다.

## API-07. 오류 형식

```ts
interface IErrorResponse {
  error: {
    code: 'INVALID_INPUT' | 'NOT_FOUND' | 'GENERATOR_VERSION_MISMATCH' | 'PAYLOAD_TOO_LARGE' | 'INTERNAL'
    message: string
    issues?: { path: string; message: string }[] // INVALID_INPUT일 때 zod 오류를 변환
  }
}
```

- `500`일 때 내부 오류 내용(스택, SQL)을 응답에 넣지 않는다.

## API-08. 출처 제한 (CORS)

- `POST /api/design-systems`: 허용 출처 목록(`ALLOWED_ORIGINS` 환경변수, 쉼표 구분)에 있는 브라우저 요청만 받는다. `Origin` 헤더가 목록에 없으면 `403`. `Origin`이 없는 서버 간 요청은 허용한다.
- `GET /api/design-systems/:id`, `GET /registry/**`: 누구나 읽을 수 있다(`Access-Control-Allow-Origin: *`). 레지스트리는 CLI가 가져가야 하므로 공개다.
- 테스트: 허용 목록 밖 출처의 `POST` → `403`.

## API-09. 요청 제한

- 요청 본문 최대 2KB. 넘으면 `413`(`PAYLOAD_TOO_LARGE`).
- v0.1은 인증과 요청 수 제한이 없다. 공개 배포 전에 Vercel 방화벽 규칙이나 미들웨어로 추가할지 결정한다(README "한계"에 적음).

## 환경변수

| 이름 | 쓰임 | 출처 |
|---|---|---|
| `DATABASE_URL` | Drizzle 연결 (Supabase 연결 풀러 주소) | Vercel 환경변수 |
| `ALLOWED_ORIGINS` | `API-08` | Vercel 환경변수 |
| `NEXT_PUBLIC_SITE_URL` | 레지스트리 URL 생성 | Vercel 환경변수 |

로컬은 `vercel env pull .env.local`로 받는다. E2E와 통합 테스트는 원격 DB를 쓰지 않는다(`agents/sensors/environment/data.md`).

## 테스트 기준 (DONE-04)
`README.md`의 DONE-04 시나리오 5개 + ID 키 순서 무관 + CORS 거절 + 본문 크기 제한.

## E2E 시나리오

작성 규칙: [e2e-registry.md](../../sensors/test-authoring/e2e-registry.md). 스펙 헤더 `covers:`에 아래 스펙 ID를 적는다.

| ID | 조건/행동 → 기대 결과 | 다루는 스펙 ID | 폴더 |
|---|---|---|---|
| `E2E-REG-01` | 레지스트리 인덱스 조회 → `200`, 도메인에 맞는 항목 목록 | API-05 | `e2e/registry/` |
| `E2E-REG-02` | 각 레지스트리 항목 → 보관한 shadcn 항목 스키마 통과 | API-06, DONE-04 | `e2e/registry/` |
| `E2E-REG-03` | 레지스트리 항목 파일 내용 = 조회 API 응답의 같은 파일 내용 | API-05, P-01 | `e2e/registry/` |
| `E2E-REG-04` | 조회·레지스트리 응답에 `Access-Control-Allow-Origin: *` | API-08 | `e2e/registry/` |
| `E2E-REG-05` | 허용 목록 밖 출처로 생성 요청 → `403`, 허용 출처 → `201`/`200` | API-08 | `e2e/registry/` |

상태 코드·오류 형식·ID 규칙(`DONE-04` 시나리오 1~4)은 E2E가 아니라 API 통합 테스트(Vitest + 로컬 DB)로 검증한다.
