# 서버 코드 (SRV)

`apps/web`의 라우트 핸들러, 서버 컴포넌트의 데이터 읽기, `src/server/`(서비스·저장소·DB)를 쓰는 방법. 응답 형식과 상태 코드는 [domain/api.md](../domain/api.md), DB 운영 정책은 [data.md](../../sensors/environment/data.md)가 정본이다.

## SRV-01. 서버 전용 모듈은 `server-only`로 막는다

`src/server/` 아래 모든 파일은 `import 'server-only'`를 가진다. 클라이언트 컴포넌트가 실수로 import하면 빌드가 실패한다.

```ts
// ✅ server/repositories/designSystemRepository.ts
import 'server-only'

import { eq } from 'drizzle-orm'
```

검사: Next.js 빌드, code-reviewer (`grep -L "server-only" apps/web/src/server/**/*.ts`가 0건)

## SRV-02. 계층과 호출 방향

| 계층 | 위치 | 하는 일 | 부를 수 있는 것 |
|---|---|---|---|
| 라우트 핸들러 | `app/**/route.ts` | 검증 → 서비스 → 응답 변환 | 서비스, `lib/api` 타입 |
| 서버 컴포넌트 | `app/**/page.tsx` | 서비스로 읽고 렌더링 | 서비스 |
| 서비스 | `server/services/` | 업무 판단, `@dsg/core` 호출 | 저장소, `@dsg/core` |
| 저장소 | `server/repositories/` | Drizzle 쿼리만 | `server/db/` |
| DB | `server/db/` | 연결(`client.ts`), 스키마(`schema.ts`) | Drizzle |

- 거꾸로 부르지 않는다(저장소 → 서비스 ❌). 같은 계층끼리는 서비스 → 서비스만 허용한다.
- Drizzle(`drizzle-orm`, `db`)은 `server/repositories/`와 `server/db/`에서만 import한다.

검사: code-reviewer (자동화 후보: Biome `style/noRestrictedImports`)

## SRV-03. 라우트 핸들러는 세 단계만

입력 검증 → 서비스 호출 → 응답 변환. 업무 판단(버전 비교, 충돌 처리)과 DB 접근을 핸들러에 쓰지 않는다.

```ts
// ✅ app/api/design-systems/route.ts
export async function POST(request: Request) {
  try {
    assertAllowedOrigin(request)
    const body = await readJsonBody(request, MAX_BODY_BYTES)
    const input = parseOrThrow(designSystemInputSchema, body)
    const { isCreated, designSystem } = await createDesignSystem(input)
    return Response.json(toDesignSystemResponse(designSystem), { status: isCreated ? 201 : 200 })
  } catch (error) {
    return toErrorResponse(error)
  }
}

// ❌ 핸들러가 DB와 업무 판단을 직접
export async function POST(request: Request) {
  const body = await request.json()
  const rows = await db.select().from(designSystems).where(eq(designSystems.id, id))
  if (rows.length > 0) return Response.json(rows[0])
```

검사: code-reviewer

## SRV-04. 오류는 `API-07` 모양 하나로

- 예상한 실패는 서비스·검증 함수가 `ApiError(code, status, message, issues?)`를 던진다. `code`는 `API-07`의 유니온 값만 쓴다.
- 핸들러는 `catch`에서 `toErrorResponse(error)` 하나로 바꾼다. 핸들러마다 오류 JSON을 손으로 만들지 않는다.
- zod 실패는 `400 INVALID_INPUT`, `issues`는 `{ path: issue.path.join('.'), message }`로 바꾼다.
- 모르는 오류는 서버 로그에만 남기고 `500 INTERNAL`과 일반 문구로 응답한다. 스택·SQL을 응답에 넣지 않는다.

```ts
// ✅
throw new ApiError('GENERATOR_VERSION_MISMATCH', 409, '이 디자인 시스템은 이전 생성기 버전으로 만들어졌습니다. 같은 입력으로 다시 생성하세요')

// ❌ 정해지지 않은 코드, 내부 정보 노출
return Response.json({ error: 'db failed', detail: String(error) }, { status: 500 })
```

검사: tsc (`code` 유니온), 통합 테스트(`DONE-04`), code-reviewer

## SRV-05. 응답은 변환 함수를 거친다

DB 행이나 `@dsg/core` 결과를 그대로 응답하지 않는다. `toDesignSystemResponse`처럼 응답 타입(`IDesignSystemResponse`)을 돌려주는 변환 함수를 거친다. 결과물은 저장하지 않고 응답할 때 다시 생성한다(`P-02`).

검사: tsc, code-reviewer

## SRV-06. 저장소 함수

- 테이블 하나에 파일 하나: `designSystemRepository.ts`. 함수 이름은 [naming.md](naming.md) NAME-06의 `find`/`save`.
- 없으면 `null`을 돌려준다(예외를 던지지 않는다). 있는지 없는지에 따른 판단은 서비스가 한다.
- 반환 타입은 Drizzle 추론 타입이 아니라 앱의 interface다. 저장소 밖으로 Drizzle 타입이 새지 않게 한다.
- DB 이름은 snake_case(`generator_major`), TS 속성은 camelCase(`generatorMajor`)로 스키마에서 매핑한다.

```ts
export const findDesignSystem = async (id: string): Promise<Nullable<IStoredDesignSystem>> => {
  const [row] = await db.select().from(designSystems).where(eq(designSystems.id, id)).limit(1)
  return row ? toStoredDesignSystem(row) : null
}
```

검사: code-reviewer

## SRV-07. 서버 컴포넌트는 서비스를 직접 부른다

서버 컴포넌트는 자기 앱의 API를 `fetch`하지 않고 서비스 함수를 부른다. 없으면 `notFound()`([components.md](components.md) COMP-10).

```tsx
// ✅
const designSystem = await loadDesignSystem(id)
// ❌ 같은 서버로 HTTP 왕복
const response = await fetch(`${process.env.NEXT_PUBLIC_SITE_URL}/api/design-systems/${id}`)
```

검사: code-reviewer

## SRV-08. 변경은 라우트 핸들러로만

v0.1은 Server Actions를 쓰지 않는다. 생성 API는 CLI·다른 클라이언트도 쓰는 공개 계약(`API-01`)이므로 화면도 같은 `POST /api/design-systems`를 부른다.

검사: code-reviewer (`grep -rn "'use server'" apps/web/src`가 0건)

## SRV-09. 환경변수는 한 파일에서 읽는다

- 서버 환경변수는 `server/env.ts`의 `getServerEnv()`가 zod로 검증해 돌려준다. 다른 파일에서 `process.env`를 읽지 않는다.
- 모듈을 불러올 때가 아니라 부를 때 검증한다. `next build`는 라우트 모듈을 불러오지만 빌드 환경에는 런타임 환경변수가 없을 수 있다.
- 클라이언트에서 쓸 값은 `NEXT_PUBLIC_` 접두사만. 키 목록과 출처는 [secrets.md](../../sensors/environment/secrets.md).

```ts
// ✅
import { getServerEnv } from '@/server/env'
const origins = getServerEnv().ALLOWED_ORIGINS
// ❌
const origins = process.env.ALLOWED_ORIGINS?.split(',') ?? []
```

검사: code-reviewer (`grep -rn "process.env" apps/web/src`가 `server/env.ts`와 `NEXT_PUBLIC_`만)

## SRV-10. 환경마다 다른 것은 서버가 core에 주입한다

`@dsg/core`는 Node API를 모른다([core-package.md](core-package.md) CORE-03). 해시처럼 런타임에 따라 다른 기능은 `server/`가 구현해 인자로 넘긴다.

```ts
// server/hash.ts
import 'server-only'

import { createHash } from 'node:crypto'

export const sha256Hex = async (text: string): Promise<string> => createHash('sha256').update(text).digest('hex')

// server/services/designSystemService.ts
const id = await createDesignSystemId(input, sha256Hex)
```

검사: Biome `style/useNodejsImportProtocol`(error), code-reviewer

## SRV-11. Promise를 흘리지 않는다

서버 코드의 Promise는 모두 `await`하거나 반환한다. 응답을 보낸 뒤 실행되는 "던지고 잊는" 호출을 두지 않는다(서버리스 환경에서는 응답 후 실행이 보장되지 않는다).

검사: code-reviewer (자동화 후보: Biome `nursery/noFloatingPromises`)
