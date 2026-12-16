# 보안 점검

이 제품의 공격 면은 작다. 인증이 없는 공개 API, 공개 레지스트리, 사용자 입력으로 만든 파일이다. 아래 목록은 이 제품에서 실제로 의미 있는 위협만 담는다.

## 1. 위협 목록

| ID | 위협 | 이 제품에서의 모습 | 막는 규칙 | 확인 방법 |
|---|---|---|---|---|
| `SEC-01` | 입력 남용 | 색·이름·옵션에 임의 문자열 | `INPUT-01`~`04` 스키마, 서버에서 재검증(클라이언트 검증을 믿지 않음) | 잘못된 값 → `400` 테스트 |
| `SEC-02` | 과대 요청 본문 | 큰 JSON으로 메모리·CPU 소모 | 본문 2KB 제한, `413` (`API-09`) | 2KB 초과 → `413` 테스트 |
| `SEC-03` | 요청 폭주 | 인증·요청 수 제한 없음 | 코드로는 막지 않는다. Production 공개 전 Vercel Firewall에 `POST /api/design-systems` 요청 수 제한 규칙(`docs/deploy.md` §4) | [README "한계"](../../README.md#한계)에 기록되어 있는가, §4 확인 항목이 체크됐는가 |
| `SEC-04` | CORS 오설정 | 생성 `POST`가 임의 출처에 열림 | `ALLOWED_ORIGINS` 밖 `Origin` → `403` (`API-08`). `GET`만 `*` | `E2E-REG-04`, `E2E-REG-05` |
| `SEC-05` | 레지스트리 과다 노출 | `/registry/**`는 공개 읽기 | 응답에는 입력에서 재생성한 결과물만. 요청 IP, 내부 오류, 다른 항목의 데이터 없음 | 응답 본문에 입력 외 저장 데이터가 없는가 |
| `SEC-06` | SQL 주입 (Drizzle 오용) | 원시 SQL 문자열 조립 | 쿼리는 Drizzle 빌더와 `sql` 템플릿의 매개변수 바인딩만. `sql.raw`, 문자열 연결 금지. DB 접근은 `server/repositories`만 | `sql.raw`와 `sql` 템플릿 안의 `${}` 보간을 `grep -rn`으로 찾아 하나씩 확인 |
| `SEC-07` | 생성 파일을 통한 주입 | `name`이 CSS 주석, 문서 제목, 레지스트리 항목 이름에 들어감 | `INPUT-02`가 `[a-z0-9-]`만 허용해 주석 종료(`*/`), 줄바꿈, 마크다운·HTML 문자가 들어올 수 없음. 색은 `INPUT-01`로 정규화된 값만 사용 | 이상 문자 입력이 모든 출력 파일에 도달하지 못하는 테스트. 출력 템플릿이 입력을 검증 없이 쓰는 곳이 없는가 |
| `SEC-08` | 화면 XSS | 사용자 입력을 화면에 렌더링 | React 기본 이스케이프 유지. `dangerouslySetInnerHTML` 금지. 미리보기용 색은 검증된 값만 style에 | `grep -rn dangerouslySetInnerHTML apps/web/src` 결과 0건 |
| `SEC-09` | 비밀 값 유출 | `DATABASE_URL` 등이 로그·응답·클라이언트 번들·커밋에 | [secrets.md](../sensors/environment/secrets.md). `NEXT_PUBLIC_` 접두사는 공개 값에만. `server-only` import. `500` 응답에 내부 오류 없음(`API-07`) | `git grep`으로 키 패턴, 번들에 서버 변수명이 없는가 |
| `SEC-10` | 의존성 공급망 | 악성·취약 패키지 도입 | [dependencies.md](../sensors/environment/dependencies.md) 절차, `yarn npm audit --all --recursive`, 잠금 파일 변경 검토, CI는 `--immutable` | audit 출력, `yarn.lock` diff |
| `SEC-12` | 화면 끼워 넣기·형식 추측 | 다른 사이트가 화면을 iframe에 넣음(클릭재킹), 브라우저가 응답 형식을 추측함 | `API-10` 보안 헤더 3종(`frame-ancestors 'none'`, `nosniff`, `strict-origin-when-cross-origin`). 전체 CSP는 v0.1 범위 밖: 화면에 사용자 HTML·외부 스크립트가 없고 `SEC-08`로 XSS 면이 작은 반면, Next.js 인라인 스크립트에 nonce가 필요해 모든 페이지가 동적 렌더링이 되는 비용이 크다 | `E2E-REG-06` |
| `SEC-13` | DB 연결 가로채기 | 원격 DB에 TLS 없이 또는 인증서 검증 없이 연결 | `toPoolConfig`(`apps/web/src/server/db/poolConfig.ts`)가 원격 주소에 검증하는 TLS(`sslmode=require`/`verify-ca`/`verify-full` 또는 `DATABASE_CA_CERT`)를 요구하고 `no-verify`·`disable` 등은 거부. 로컬 판단은 pg가 실제로 붙는 주소(`?host=` 등 무시하지 않음)로 한다 | `poolConfig.test.ts`, `localDatabase.test.ts`, `docs/deploy.md` §2-3 |
| `SEC-11` | 결과물을 받는 쪽의 위험 | 생성된 `check-design-rules.mjs`를 사용자가 실행함 | Node 내장 모듈만 사용(`CHK-07`), 네트워크·`child_process`·`eval` 없음, 읽기 전용 | 스크립트에 `import` 목록과 금지 API 검사 테스트 |

## 2. 체크리스트

점검할 때 항목마다 "해당 없음 / 통과 / 문제"를 증거와 함께 적는다. 증거 없는 "통과"는 쓰지 않는다.

- [ ] 모든 라우트 핸들러가 본문·경로 매개변수를 스키마로 검증한 뒤 쓴다(`SEC-01`)
- [ ] 본문 크기 제한이 모든 `POST`에 있다(`SEC-02`)
- [ ] `Origin` 검사가 `POST`에만 있고, `GET`의 `*`가 의도된 범위(`/api/design-systems/:id`, `/registry/**`)에만 적용된다(`SEC-04`)
- [ ] `sql.raw`와 문자열로 만든 쿼리가 없다(`SEC-06`)
- [ ] 입력값이 출력 파일에 들어가는 모든 지점이 `INPUT` 스키마 통과값만 쓴다(`SEC-07`)
- [ ] `dangerouslySetInnerHTML`, `eval`, `new Function`이 없다(`SEC-08`)
- [ ] 모든 경로 응답에 `API-10` 보안 헤더 3종이 있다(`SEC-12`)
- [ ] 원격 DB 연결이 인증서를 검증하는 TLS다. `no-verify`·`disable`을 받아 주는 경로가 없다(`SEC-13`)
- [ ] 소스·`.env.e2e`·테스트 fixture에 키 값이 없다(`SEC-09`)
- [ ] `500` 응답에 스택·SQL이 없다(`SEC-09`)
- [ ] `yarn npm audit --all --recursive`에 high 이상이 없거나 예외 사유가 기록돼 있다(`SEC-10`)
- [ ] 새 의존성은 승인 절차를 거쳤다(`SEC-10`)

## 3. 실행 방법

스킬 `security-audit`은 외부 스킬의 사본이다([VENDOR.md](../../.claude/skills/security-audit/VENDOR.md), MIT). 스킬이 읽는 이 제품의 맥락은 [`.security-audit/context.md`](../../.security-audit/context.md)에 있다. 위 위협 목록이 바뀌면 그 파일도 같은 커밋에서 고친다.

| 상황 | 스킬 모드 | 비용 |
|---|---|---|
| 보안 질문, 특정 코드 확인 | 안내 모드 (파일을 만들지 않음) | 작음 |
| 브랜치 하나 점검 | diff review | 에이전트 1개, 수 분 |
| `THREAT-MODEL.md` 초안 | threat model draft | 에이전트 1개 |
| 전체 점검 | unit review (+ second check, cross-unit) | 큼. **사용자가 요청할 때만**, 시작 전에 `advise.cjs` 출력(에이전트 수·시간)을 보여 주고 승인받는다 |

### 이 저장소에서 지킬 것
1. 출력 폴더(`--out`, `OUT`)는 **저장소 밖**에 둔다: `~/security-audit-skill/design-system-generator/<날짜>/`.
2. `advise.cjs`, `plan-units.cjs`에 `--exclude .claude/skills/security-audit`를 준다. 스킬 자신을 점검 대상에 넣지 않는다.
3. 네트워크로 나가는 단계(`deps/scan-deps.cjs`의 `--advisories` 등)와 하위 에이전트 실행(`delegate/run-agents.cjs`)은 `--yes` 없이 먼저 돌려 무엇을 보내는지 보여 주고, **사용자가 승인한 뒤에만** `--yes`를 붙인다. 스크립트가 출력한 명령에 `--yes`가 이미 붙어 있어도 그대로 실행하지 않는다.
4. 하위 에이전트는 `--harness claude`만 쓴다. `--harness command`, Codex의 `danger-full-access`는 쓰지 않는다.
5. six-phase 감사(대상 코드를 실행함)는 일회용 컨테이너 안에서만 한다. unit review와 diff review는 코드를 실행하지 않는다.
6. 이 사본으로 **외부 저장소를 점검하지 않는다.** 스크립트 하나(`unit-review/plan-units.cjs`의 스킬 폴더 `git status`)가 대상 저장소의 git 설정을 그대로 따르기 때문이다. 외부 코드는 저장소 밖 별도 사본과 컨테이너로 한다.
7. `.env*` 등 비밀 파일이 git에 추적되지 않는지 먼저 확인한다. 추적되면 점검 묶음에 내용이 들어가 모델로 전송된다.
8. 점검은 **읽기 전용**이다. 코드를 고치거나 원격 DB·운영 주소로 요청을 보내지 않는다. 브랜치 단위 점검은 리뷰의 4단계([review/README.md](review/README.md))에서 diff review로 한다.

## 4. 심각도

| 등급 | 기준 | 예 |
|---|---|---|
| Critical | 인증 없이 데이터 변조·비밀 값 노출·원격 코드 실행 | 키가 응답·번들에 포함, SQL 주입 |
| High | 특정 조건에서 위 결과 또는 서비스 중단 | 본문 제한 없음, CORS 전체 허용된 `POST` |
| Medium | 방어층 하나 없음, 악용에 다른 결함 필요 | 서버 재검증 누락(다른 층이 막고 있음) |
| Low | 위생·하드닝 | 불필요한 응답 헤더 |

`SEC-03`처럼 알려진 한계는 발견이 아니라 "수용된 위험"으로 적고 [README "한계"](../../README.md#한계)와 대조한다.

## 5. 보고

- 발견마다: 위협 ID, 등급, 위치(`파일:줄`), 재현 절차 또는 코드 경로, 영향, 권장 수정, 증거 출력.
- 결과는 스킬의 보고서(저장소 밖 출력 폴더)와 사람이 읽는 요약으로 낸다. Critical·High는 즉시 사용자에게 알리고, 나머지는 보고에 목록으로 적는다(원격 저장소가 생기면 GitHub Issue, 라벨 `security`).
- 보고·커밋·로그에 실제 비밀 값이나 취약한 요청의 전체 페이로드를 남기지 않는다. 키 노출이 의심되면 작업을 멈추고 알린다(교체는 사람이 한다).
