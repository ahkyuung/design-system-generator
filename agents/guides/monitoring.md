# 모니터링과 장애 대응 (v0.1)

v0.1은 외부 모니터링 서비스를 쓰지 않는다. 있는 것만으로 "죽었는지"와 "왜 죽었는지"를 보는 것이 목표다. 도구가 정해지면 장애 분류를 스킬로 만든다.

## 1. 보는 곳

| 대상 | 도구 | 용도 | 접근 |
|---|---|---|---|
| 서버 오류·요청 | Vercel 런타임 로그 | 라우트 핸들러 로그, 5xx | 사람(대시보드). 에이전트는 사용자가 붙여 준 로그만 읽는다 |
| 사용 현황·성능 | Vercel Analytics, Speed Insights | 선택 사항. 켜면 쿠키 없는 집계만 | 사람 |
| DB | Supabase 대시보드 | 연결 수, 느린 쿼리, 용량 | 사람. 에이전트는 Supabase MCP로 **읽기만**([data.md](../sensors/environment/data.md)) |
| 배포 | Vercel 배포 목록 | 직전 배포, 롤백 | 사람 |
| CI | GitHub Actions | `harness-ci` 결과 | 읽기 |

## 2. 구조화 로그 (라우트 핸들러) — 미구현

> **미구현**: 아래 형식은 목표이고 코드에는 아직 없다. 지금 앱이 남기는 로그는 두 줄뿐이다: 처리하지 못한 오류(`apps/web/src/server/http/apiError.ts`의 `console.error('[api] 처리하지 못한 오류', error)`, 응답은 `500` `INTERNAL`)와 DB 연결 풀 오류(`apps/web/src/server/db/client.ts`, 메시지만). 둘 다 한 줄 JSON이 아니고 `event`·`route`·`durationMs` 필드가 없다. 성공 요청은 로그를 남기지 않는다. 구현할 때 이 표를 따르고 이 알림을 지운다.

`console.log`에 **한 줄 JSON**을 쓴다. Vercel 로그에서 필드로 검색할 수 있게 한다.

| 필드 | 값 |
|---|---|
| `level` | `info` / `warn` / `error` |
| `event` | `design_system.created`, `design_system.fetched`, `request.rejected`, `request.failed` 등 점으로 구분한 소문자 |
| `route` | 라우트 패턴 (`/api/design-systems`, `/registry/[id]/[item]`) |
| `status` | 응답 상태 코드 |
| `code` | `IErrorResponse.error.code` (오류일 때) |
| `id` | 디자인 시스템 ID (알 때, 16자) |
| `durationMs` | 처리 시간 |
| `message` | 사람이 읽는 한 줄 (`error`일 때 내부 원인, 응답에는 넣지 않음) |

**남기지 않는 것**: 요청 본문 전체, `name`·색 원문, IP, User-Agent, 환경변수 값, DB 연결 문자열, 스택에 섞인 비밀 값. 저장 정책([data.md](../sensors/environment/data.md) §4)과 같다.

## 3. 오류 응답 형식

모든 오류 응답은 `IErrorResponse`([api.md](domain/api.md) `API-07`)다. 상태 코드와 `code`는 쌍으로 쓴다.

| 상태 | `code` | 로그 수준 |
|---|---|---|
| 400 | `INVALID_INPUT` | `warn` |
| 403 | (출처 거절) | `warn` |
| 404 | `NOT_FOUND` | `info` |
| 409 | `GENERATOR_VERSION_MISMATCH` | `info` |
| 413 | `PAYLOAD_TOO_LARGE` | `warn` |
| 500 | `INTERNAL` | `error` (응답에는 내부 내용 없음) |

## 4. 장애 대응

"장애"는 5xx 증가, 생성·조회 불가, 레지스트리 설치 실패, 잘못된 결과물이다.

| 단계 | 누가 | 한다 |
|---|---|---|
| 1. 감지 | 사람 | Vercel 로그·사용자 제보로 확인. 증상, 시각, 요청 경로를 기록 |
| 2. 범위 파악 | 사람 + 에이전트(읽기) | 사람이 로그를 붙여 주면 에이전트가 `event`·`code`별로 묶어 원인 후보를 정리. 최근 배포·마이그레이션 여부 확인 |
| 3. 완화 | **사람만** | Vercel에서 직전 배포로 롤백. 환경변수 수정. DB 조치 |
| 4. 수정 | 에이전트 + 사람 | 재현 테스트를 먼저 쓴 `fix/` 브랜치, 일반 절차([workflow.md](workflow.md)) |
| 5. 사후 | 사람 | 수정 커밋 본문에 원인·조치·재발 방지를 기록. 로그 필드가 부족했다면 이 문서를 고침 |

에이전트가 하지 않는 것: 운영 DB 쓰기, 배포·롤백, 환경변수 변경, 키 교체([safety.md](safety.md)). 키 노출이 의심되면 즉시 멈추고 알린다([secrets.md](../sensors/environment/secrets.md)).

## 5. 아직 없는 것

- 알림(오류율 임계값 알림), 업타임 체크, 에러 수집 서비스. 공개 배포 전에 필요 여부를 결정하고 [README "한계"](../../README.md#한계)에 적는다.
- §2 구조화 로그.
