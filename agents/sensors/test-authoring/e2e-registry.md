# E2E: registry (`e2e/registry/`)

공개 조회 API, shadcn 레지스트리 항목, 출처 제한. 시나리오 목록은 [api.md](../../guides/domain/api.md)의 "E2E 시나리오" 절(`E2E-REG-*`).

상태 코드·오류 형식·ID 규칙의 세부는 API 통합 테스트(Vitest + 로컬 DB)가 맡는다(`DONE-04`). 이 폴더는 **배포된 것처럼 뜬 앱에서 공개 주소로 받아 갈 수 있는가**만 본다.

## 데이터 준비
- `createDesignSystem` 픽스처. 브라우저 화면이 필요 없으므로 `page` 대신 Playwright `request` 픽스처를 쓴다.

## 필수 단언
- **레지스트리 인덱스**: `GET /registry/<id>/registry.json` → `200`, 항목 목록이 도메인에 맞다(금융이면 컴포넌트 2개 포함).
- **항목 스키마**: 각 항목 JSON이 저장소에 보관한 shadcn 레지스트리 항목 스키마를 통과한다. 스키마는 API 통합 테스트와 같은 보관본(`apps/web/src/test/__fixtures__/shadcnRegistryItemSchema.json`, `shadcnRegistrySchema.json`)을 쓰고, 검증 함수는 `e2e/_support/schema.ts` 하나만 쓴다.
- **항목 내용 = 결과물**: 항목 안 파일 내용이 `GET /api/design-systems/<id>` 응답의 같은 경로 파일 `content`와 같다.
- **공개 읽기**: 레지스트리와 조회 응답에 `Access-Control-Allow-Origin: *`.
- **출처 제한**: 허용 목록 밖 `Origin` 헤더로 `POST /api/design-systems` → `403`. 허용 출처(`ALLOWED_ORIGINS`)로는 `201` 또는 `200`.
- **보안 헤더(`E2E-REG-06`)**: 화면·조회·레지스트리·생성 사전 요청(`OPTIONS`) 응답 헤더가 `api.md` `API-10`의 3종을 담는다(`toMatchObject`, 헤더 이름은 소문자). 같은 응답의 CORS 헤더도 함께 단언해 두 설정이 서로 덮지 않는지 본다.

## 함정
- shadcn CLI로 실제 설치(`npx shadcn add`)까지 하는 테스트는 E2E에 넣지 않는다. 외부 패키지 다운로드가 필요하고(`e2e-data.md` §4 위반) 느리다. 설치 확인은 데모(`DEMO`) 단계의 수동 절차로 한다.
- 스키마 파일을 받은 날짜와 URL은 `apps/web/src/test/__fixtures__/shadcnSchemas.ts` 머리 주석에 적는다. 스키마를 고칠 때는 날짜를 갱신한다.
