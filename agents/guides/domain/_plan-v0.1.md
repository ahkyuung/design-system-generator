# 구현 계획: design-system-generator v0.1

> 확정 스택(Next.js App Router, Supabase Postgres + Drizzle, Tailwind v4 + shadcn, Node 24, Vercel) 기준이다.
> 진행 규칙은 [workflow.md](../workflow.md)를 따른다. 이 파일이 진행의 정본이고, 태스크 하나의 기록은 커밋으로 남는다. 한 번에 하나, 끝내는 커밋에서 체크하고 멈춘다.
> `👤` 표시는 사람이 하는 단계다. 에이전트는 그 앞까지 준비하고 멈춘다.

## 진행 상황

- [x] T1. 모노레포 세팅
- [x] T2. core: 입력과 팔레트
- [x] T3. core: 의미·도메인 토큰
- [x] T4. core: 대비 검증과 보정
- [x] T5. core: 결과물 생성
- [x] T6. checker: 규칙 검사
- [x] T7. api: 앱 골격, 생성 API와 레지스트리
- [x] T8. web: 생성기 화면과 E2E
- [ ] T9. 데모 전후 비교 (👤 포함)
- [ ] T10. README
- [ ] T11. 배포 (👤 포함)

의존 순서: T1 → T2 → T3 → T4 → T5 → T6 → T7 → T8 → T9 → T10. T11은 T7 이후 언제든 가능하다.

---

## T1. 모노레포 세팅

- **관련 스펙:** §0, [structure.md](../structure.md), [dependencies.md](../../sensors/environment/dependencies.md)
- **이미 있는 것(하네스):** Yarn 4.12 고정, `.yarnrc.yml`(`enableScripts: false`, `npmMinimalAgeGate`), `biome.json`, `tsconfig.base.json`, Node 24 고정, `.gitignore`, `.editorconfig`
- **할 일**
  - 루트 `package.json`에 workspaces(`packages/*`, `apps/*`) 추가. `examples/`는 넣지 않는다
  - Vitest 설치(게이트)와 루트 설정(workspace 프로젝트 방식)
  - 루트 스크립트 추가: `test`, `build`, `check:examples`(아직 대상이 없으면 "대상 없음" 출력 후 통과). `lint`·`typecheck`는 패키지까지 포함하도록 넓힌다
  - 빈 패키지 골격: `packages/core`(`@dsg/core`, `src/index.ts`), `packages/checker`(`@dsg/checker`, `src/check-design-rules.mjs`), 각각 샘플 테스트 1개와 tsconfig(루트 base 확장)
  - `harness-ci.yml`에 `yarn test`, `yarn build` 추가. [checks.md](../../sensors/checks.md)의 "활성 조건" 문구 갱신
- **완료 조건**
  - [ ] `yarn install` 성공. 막힌 install 스크립트가 있으면 목록 보고
  - [ ] 샘플 테스트 2개가 `yarn test`에서 실행됨
  - [ ] `yarn harness:check` 통과
- **검증:** `yarn install && yarn lint && yarn typecheck && yarn test && yarn build && yarn harness:check`
- **커밋:** `chore: 모노레포와 테스트 도구 세팅`

## T2. core: 입력과 팔레트

- **관련 스펙:** `INPUT-01`~`04`, `PAL-01`~`05`
- **할 일**
  - `src/input.ts`: zod strict 스키마, `normalizeInput` (zod는 core의 유일한 런타임 의존성. 게이트)
  - `src/color/`: hex ↔ OKLCH 변환, sRGB 범위 판정, 채도 줄이기(이분 탐색), `formatOklch`. 직접 구현하고 변환식 출처 URL을 주석으로 남긴다
  - `src/palette.ts`: `createPalette(hue, chroma)`, `createPalettes(input)`
- **완료 조건**
  - [ ] hex → OKLCH → hex 왕복 오차가 채널당 1 이하 (테스트 색 10개)
  - [ ] 팔레트 단계별 L이 `PAL-02` 표와 일치
  - [ ] 모든 출력 색이 sRGB 범위 안
  - [ ] 무채색 입력(`#808080`)에서 `PAL-05` 동작
  - [ ] 잘못된 입력(색 형식, 이름 형식, 모르는 키)에서 zod 오류
  - [ ] `normalizeInput`이 멱등 (두 번 적용해도 같음)
- **검증:** `yarn workspace @dsg/core test && yarn lint && yarn typecheck`
- **커밋:** `feat(core): 입력 스키마와 OKLCH 팔레트 생성`

## T3. core: 의미·도메인 토큰

- **관련 스펙:** `SEM-01`~`03`, `INPUT-03`, `INPUT-04`
- **할 일**
  - `src/tokens.ts`: `TCoreTokenName`·`TFinanceTokenName` 유니온, `createTokens(palettes, input)`
  - `primary-foreground` 선택(대비 높은 쪽). 대비 계산은 `src/color/contrast.ts`에 최소 구현을 먼저 만든다(T4에서 완성)
- **완료 조건**
  - [ ] `SEM-01`, `SEM-02` 표의 모든 토큰이 light/dark 양쪽에 존재 (누락 시 타입 오류)
  - [ ] `priceConvention` kr/global에 따라 `price-up`/`price-down` 색이 바뀜
  - [ ] `domain: general`이면 금융 토큰이 없음
  - [ ] `radius` 4가지 매핑 테스트
- **검증:** `yarn workspace @dsg/core test && yarn lint && yarn typecheck`
- **커밋:** `feat(core): 의미 토큰과 금융 도메인 토큰`

## T4. core: 대비 검증과 보정

- **관련 스펙:** `CON-01`~`06`
- **할 일**
  - `src/color/contrast.ts`: WCAG 2.x 상대 휘도, 대비 계산
  - `src/contrast-checks.ts`: 검사 쌍 상수, `checkAndAdjust(tokens, pairs?)`
  - 보정 규칙: 글자 쪽 L 이동, 고정 글자색은 배경 쪽 이동 (`CON-03`)
- **완료 조건**
  - [ ] 흰색/검정 대비 21, 같은 색 대비 1
  - [ ] 알려진 쌍 3개 이상이 외부 계산기 값과 소수 둘째 자리까지 일치 (계산기 URL을 테스트 주석에)
  - [ ] `#facc15`(노랑) 입력에서 `primary-foreground/primary` 통과
  - [ ] 보정된 검사는 `adjusted`, `from`, `to`, `adjustedToken`이 채워짐
  - [ ] `border/background`는 미달이어도 `warn`이고 `passed`에 영향 없음
  - [ ] 검사 쌍을 주입해 보정 불가 상황을 만들고 `fail`과 `passed: false` 확인
- **검증:** `yarn workspace @dsg/core test && yarn lint && yarn typecheck`
- **커밋:** `feat(core): 대비 검증과 자동 보정`

## T5. core: 결과물 생성

- **관련 스펙:** `OUT-01`~`06`
- **할 일**
  - `src/generate.ts`: 공개 진입점 `generate(input)`
  - `src/outputs/`: `themeCss`, `agentsMd`, `designMd`, `designRulesJson`, `statusBadgeTsx`, `priceTextTsx` 각각 문자열을 돌려주는 순수 함수
  - `scripts/check-design-rules.mjs` 내용은 T6에서 연결한다. 지금은 자리만 둔다(`TODO(T6)`)
- **완료 조건**
  - [ ] 같은 입력 두 번 → `files` 완전히 동일
  - [ ] 대표 입력 2개(`#2563eb` finance kr, `#facc15` finance global)의 결과물 파일 스냅샷, 두 리포트 모두 `passed: true` (`DONE-02`)
  - [ ] `theme.css`가 Tailwind v4 문법(`@theme inline`)이고 모든 토큰이 `--color-*`로 연결됨
  - [ ] 생성된 `AGENTS.md`에 토큰 목록이 들어감
  - [ ] 컴포넌트 템플릿이 TSX로 파싱됨 (TypeScript 컴파일러 API 구문 검사)
- **검증:** `yarn workspace @dsg/core test && yarn lint && yarn typecheck && yarn build`
- **커밋:** `feat(core): 테마 CSS·규칙 문서·도메인 컴포넌트 생성`

## T6. checker: 규칙 검사

- **관련 스펙:** `CHK-01`~`07`, `DS001`~`DS007`
- **할 일**
  - `packages/checker/src/check-design-rules.mjs`: 단일 파일, Node 내장 모듈만, 맨 위 `// @ts-check`
  - 구성(파일 안 함수로 분리): 설정 읽기 → 파일 찾기 → 클래스 문자열·style 추출 → 규칙 적용 → 출력
  - `fixtures/pass/DS00x.tsx`, `fixtures/fail/DS00x.tsx` (규칙마다)
  - core 결과물의 `scripts/check-design-rules.mjs`에 이 파일 내용을 넣는다(빌드 때 문자열로 포함하는 스크립트). core는 checker를 import하지 않는다
- **완료 조건**
  - [ ] 규칙 7개 각각 pass fixture 0건, fail fixture 1건 이상 (`DONE-03`)
  - [ ] 변형 접두사(`hover:`, `dark:`, `md:`)가 붙은 위반도 감지
  - [ ] DS002·DS004 중복 시 DS002만, DS001·DS003 중복 시 DS001만 보고
  - [ ] 종료 코드: error 있으면 1, warn만 있으면 0, 사용법 오류 2
  - [ ] `--json`, `--cwd`, `--config` 동작
  - [ ] `--cwd packages/checker/fixtures/fail` 실행 출력을 보고에 첨부
  - [ ] core 결과물의 검사 스크립트가 checker 원본과 바이트 단위로 같음
- **검증:** `yarn workspace @dsg/checker test && yarn workspace @dsg/core test && yarn lint && yarn typecheck`
- **커밋:** `feat(checker): 디자인 규칙 검사 스크립트`

## T7. api: 앱 골격, 생성 API와 레지스트리

- **관련 스펙:** `API-01`~`09`, `P-02`, [data.md](../../sensors/environment/data.md), [code/server.md](../code/server.md)
- **먼저 정할 것(👤):** 로컬 DB 실행 방법. 이 컴퓨터에는 Docker도 Postgres도 없다. 후보는 태스크 시작 때 비교해서 묻는다
  - **결정:** Homebrew `postgresql@17` 하나를 `yarn db:start`(`tools/local-db.mjs`)로 `localhost:54329`에 띄운다. 개발은 `dsg_dev`, 통합 테스트는 실행마다 `dsg_test_<난수>`. Docker용 `docker-compose.yml`은 같은 포트의 대안(미검증). [data.md](../../sensors/environment/data.md) §1
- **할 일**
  - `apps/web`: Next.js(App Router, `src/`) 최소 골격을 직접 작성한다(`create-next-app` 생성물 전체를 들이지 않는다). 의존성은 게이트를 거친다
  - `src/server/db/schema.ts`(Drizzle, `design_systems` 테이블), 마이그레이션 생성, `src/server/repositories/`, `src/server/services/`
  - 라우트: `POST /api/design-systems`, `GET /api/design-systems/[id]`, `GET /registry/[id]/[item]`
  - ID 생성(`createDesignSystemId`, 해시 주입), 본문 2KB 제한, 출처 검사, 오류 형식(`API-07`)
  - 레지스트리 변환은 `@dsg/core`의 순수 함수로. **shadcn 레지스트리 스키마를 공식 문서에서 확인**하고 fixture로 저장, URL을 주석에
  - 통합 테스트(`*.integration.test.ts`): 로컬 DB에서만, 원격 주소면 거부
  - T5에서 남긴 자리표시 두 곳을 정한다: 결과물 `design-rules.json`의 `$schema` 주소와 `DESIGN.md`의 재생성 안내(생성기 URL + ID). `generate`에 사이트 주소·ID를 넘기는 옵션을 둘지, 두 항목을 결과물에서 뺄지 태스크 시작 때 정한다
    - **결정:** 결과물에서 뺀다(`P-01`). `design-rules.json`에 `$schema`를 넣지 않고(검사기는 허용 키로 계속 받음), `DESIGN.md` 재생성 안내는 정규화 입력 JSON과 생성기 버전만 둔다(`OUT-04`, `OUT-05`)
- **완료 조건**
  - [ ] `DONE-04`의 다섯 시나리오가 통합 테스트로 통과
  - [ ] ID가 키 순서와 무관 (같은 내용, 다른 키 순서 → 같은 ID)
  - [ ] 레지스트리 응답이 저장한 공식 스키마로 검증됨 (오프라인)
  - [ ] 허용 출처 밖 `POST` 거절, `GET`은 공개
  - [ ] 2KB 초과 본문 거절
  - [ ] `yarn workspace @dsg/web build` 성공
- **검증:** `yarn workspace @dsg/web test && yarn workspace @dsg/web build && yarn lint && yarn typecheck`
- **커밋:** `feat(api): 디자인 시스템 생성 API와 shadcn 레지스트리`

## T8. web: 생성기 화면과 E2E

- **관련 스펙:** `WEB-01`~`08`, E2E 시나리오 전체(`E2E-GEN`, `E2E-PRV`, `E2E-RPT`, `E2E-EXP`, `E2E-REG`, `E2E-A11Y`), [ui/](../ui/README.md), [test-authoring/](../../sensors/test-authoring/README.md)
- **할 일**
  - Tailwind v4 + shadcn 초기화. 필요한 컴포넌트만 추가(게이트): button, card, input, label, radio-group, table, tabs, alert-dialog
  - `src/features/`: generator(입력 폼), preview(스코프 미리보기), report(대비 리포트), export(파일 보기·복사)
  - 미리보기는 래퍼 하나에 CSS 변수만 주입한다([ui/tokens.md](../ui/tokens.md)의 예외 규칙)
  - `components/domain/`의 `StatusBadge`, `PriceText`는 core 템플릿과 같은 구현
  - Playwright 설정(`.env.e2e`, 실행마다 새 DB, 원격 거부), 스크립트 `e2e`, `e2e:file`, `e2e:burn-in`, `test:e2e:scope`
  - E2E 스펙은 `e2e-planner` → `e2e-generator` 순서로 작성, 스펙마다 `covers:` 헤더
- **완료 조건**
  - [ ] `DONE-05` E2E 흐름 통과, 기획 문서의 E2E 시나리오 ID가 모두 `covers:`에 있음
  - [ ] axe로 라이트·다크 미리보기 위반 0
  - [ ] `node packages/checker/src/check-design-rules.mjs --cwd apps/web` error 0, DS006 경고 0 (`WEB-07`)
  - [ ] 375px 폭에서 가로 스크롤 없음 (스크린샷 첨부)
  - [ ] 키보드만으로 입력 → 생성 → 복사까지 가능
  - [ ] 새 스펙 burn-in 통과
- **검증:** `yarn workspace @dsg/web build && yarn e2e && yarn lint && yarn typecheck && yarn harness:check`
- **커밋:** `feat(web): 생성기 입력·미리보기·검증 리포트 화면`

## T9. 데모 전후 비교 (👤 포함)

- **관련 스펙:** `DEMO-01`~`05`
- **에이전트가 할 일**
  - `examples/prompt.md` (`DEMO-01` 문구 그대로)
  - `examples/withdrawal-before/`: Next.js + Tailwind v4 + shadcn 기본 프로젝트 골격 (화면 없음, 규칙 파일 없음)
  - `examples/withdrawal-after/`: 같은 골격 + `#2563eb`, finance, kr, 둥글기 보통으로 생성한 결과물 설치
  - `examples/config/before-rules.json`, `yarn check:examples` 스크립트(`DEMO-04`)
  - 여기까지 하고 **멈춘다**
- **👤 사람이 할 일:** `DEMO-05` 2~4단계 (저장소 밖 복사 → 새 AI 세션 → 화면 생성 → 기록)
- **이후 에이전트가 할 일:** `yarn check:examples` 실행, 결과 파일 커밋, `examples/README.md`에 실제 출력 붙이기
- **완료 조건**
  - [ ] 두 결과 파일이 실제 실행 출력 (`DONE-06`)
  - [ ] `examples/README.md`에 도구·모델·날짜·격리 확인 기록
  - [ ] 숫자를 가공하거나 요약으로 바꾸지 않음
- **검증:** `yarn check:examples`
- **커밋:** `docs: 규칙 적용 전후 비교 데모`

## T10. README

- **관련 스펙:** §11
- **할 일**
  - 루트 `README.md`를 §11 목차대로 다시 쓴다(지금 것은 하네스 단계용)
  - 전후 비교는 `examples/results/`의 실제 결과를 인용
  - 흐름 그림은 Mermaid
  - 설계 결정 각 항목은 3~5줄, "무엇을 → 왜 → 대안과 버린 이유" 순서
  - AI 사용 범위 문구는 스펙 그대로
- **완료 조건**
  - [ ] 새로 클론한 임시 폴더에서 실행 방법대로 `yarn install && yarn build && yarn test`가 동작
  - [ ] README의 명령·경로가 실제와 일치 (`yarn doc-links`)
  - [ ] 과장 표현 없음 ("완벽한", "모든 문제를 해결" 등)
- **검증:** `yarn lint && yarn typecheck && yarn test && yarn build && yarn e2e && yarn harness:check`
- **커밋:** `docs: README`

## T11. 배포 (👤 포함)

- **관련 스펙:** [delivery.md](../../sensors/environment/delivery.md) §4, [secrets.md](../../sensors/environment/secrets.md), [data.md](../../sensors/environment/data.md)
- **👤 사람이 할 일**
  - GitHub 원격 저장소 생성과 첫 push (Vercel 연결에 필요, [delivery.md](../../sensors/environment/delivery.md) §5)
  - Supabase 프로젝트 생성, 연결 풀러 주소 확보
  - Vercel 프로젝트 연결(루트 디렉터리 `apps/web`), 환경변수 등록(`DATABASE_URL`, `ALLOWED_ORIGINS`, `NEXT_PUBLIC_SITE_URL`)
  - 마이그레이션 원격 적용
- **에이전트가 할 일**
  - 배포 설정 파일과 절차 문서(사람이 따라 할 명령 목록) 준비
  - Preview 배포가 뜬 뒤 `DONE-04` 시나리오를 Preview 주소에서 **읽기 요청만으로** 확인하는 점검표 작성
- **완료 조건**
  - [ ] Preview 주소에서 생성기 화면이 열림
  - [ ] `npx shadcn add <레지스트리 주소>` 형식의 주소가 응답함
- **검증:** Preview 주소에서 수동 확인 (기록을 보고에 남김)
- **커밋:** `chore: Vercel 배포 설정`
