# design-system-generator

브랜드 색 하나와 몇 가지 선택(도메인, 가격 표기 관례, 모서리 둥글기)을 받아서, **AI 코딩 에이전트가 따라 만들 수 있는 디자인 시스템 묶음**을 생성하는 도구입니다. 묶음에는 Tailwind v4 테마, 대비 리포트, 에이전트용 규칙 문서, 규칙 검사 스크립트, 금융 컴포넌트, shadcn 레지스트리가 들어 있습니다.

![데모: 브랜드 색과 옵션을 고르고 생성하기를 누르면 미리보기, 팔레트, 대비 리포트, 결과물 파일과 설치 명령이 나온다](docs/images/demo.gif)

제품 기획(요구사항 정본): [agents/guides/domain/README.md](agents/guides/domain/README.md)

## 기능

| 기능 | 내용 |
|---|---|
| 팔레트 생성 | 브랜드 색 하나에서 OKLCH 11단계 팔레트를 만듭니다. 금융 도메인은 상태·등락 색 계열(red, amber, green, blue)을 함께 만듭니다 |
| 의미 토큰 | 라이트·다크 두 모드의 의미 토큰과 금융 도메인 토큰(상승·하락·보합, 상태)을 만듭니다. 등락 색은 한국 관례(상승 빨강)와 글로벌 관례(상승 초록) 중에서 고릅니다 |
| 대비 검사와 보정 | 글자·배경 토큰 쌍을 WCAG 기준으로 검사하고, 기준에 못 미치는 쌍은 색을 보정합니다. 쌍마다 결과를 리포트로 보여 줍니다 |
| 미리보기 | 생성된 토큰을 입힌 버튼, 카드, 입력, 표, 상태 배지, 등락 표시를 라이트·다크로 나란히 보여 줍니다 |
| 결과물 파일 | Tailwind v4 테마, 에이전트용 규칙 문서(`AGENTS.md`), 사람용 설명(`DESIGN.md`), 규칙 설정, 검사 스크립트, 금융 컴포넌트 2개를 만듭니다 |
| shadcn 레지스트리 | 결과마다 레지스트리 주소가 생겨서 `npx shadcn add` 명령으로 대상 프로젝트에 설치합니다 |
| 규칙 검사 스크립트 | 토큰을 벗어난 색, 임의 값, 포커스 표시 제거 등 7개 규칙(`DS001`~`DS007`)을 검사합니다. 의존성 없이 Node만으로 실행합니다 |
| 같은 입력, 같은 결과 | 같은 입력이면 결과 주소와 파일 내용이 항상 같습니다. 결과 주소를 공유하면 받은 사람이 같은 입력으로 폼을 채워 고쳐 쓸 수 있습니다 |

## 흐름

```mermaid
flowchart LR
  input["입력<br/>브랜드 색 · 이름 · 도메인<br/>가격 관례 · 둥글기"] --> palette["팔레트<br/>OKLCH 11단계"]
  palette --> tokens["의미 토큰<br/>라이트 · 다크<br/>+ 금융 도메인 토큰"]
  tokens --> contrast["대비 검사와 보정<br/>WCAG 기준"]
  contrast --> outputs["결과물 파일"]
  contrast --> report["대비 리포트"]
  outputs --> registry["shadcn 레지스트리<br/>/registry/&lt;id&gt;/&lt;item&gt;.json"]
```

같은 입력이면 파일 내용과 순서까지 같은 결과가 나옵니다. DB에는 입력만 저장하고, 결과물은 요청할 때마다 다시 만듭니다.

## 사용법

### 1. 생성

브랜드 색(hex), 이름, 도메인(일반·금융), 가격 관례(금융일 때: 한국은 상승 빨강, 글로벌은 상승 초록), 둥글기를 고르고 **생성하기**를 누릅니다. 결과 주소는 `/design-systems/<id>`이고, 같은 입력이면 항상 같은 주소입니다. 이 주소를 열면 폼이 그 결과의 입력값으로 채워져서 값을 고쳐 다시 생성할 수 있습니다.

### 2. 결과 확인

![생성 결과 화면: 왼쪽에 입력 폼, 오른쪽에 입력 요약과 라이트·다크 미리보기](docs/images/result-overview.png)

| 구역 | 내용 |
|---|---|
| 미리보기 | 생성된 토큰을 입힌 버튼, 카드, 입력, 표, 상태 배지, 등락 표시, 출금 예시. 라이트와 다크를 나란히 보여 줍니다 |
| 팔레트 | 색 계열마다 11단계의 OKLCH 값과 hex. 금융 도메인은 brand, neutral, red, amber, green, blue |
| 대비 리포트 | 글자·배경 토큰 쌍마다 대비비, 기준, 결과(통과·보정·경고·실패). 보정한 쌍은 원래 값과 바뀐 값을 함께 적습니다 |
| 결과물 파일 | 파일별 내용과 복사 버튼, 설치 명령. 금융 도메인은 7개, 일반 도메인은 컴포넌트 2개를 뺀 5개 |

![팔레트: brand와 neutral 단계별 색 견본, OKLCH 값, hex](docs/images/palette.png)

![대비 리포트: 48개 쌍의 대비비와 결과. 보정한 쌍은 바뀐 값을 표시](docs/images/contrast-report.png)

### 3. 내 프로젝트에 설치

결과 화면의 설치 명령을 복사해 대상 프로젝트(Next.js + Tailwind v4 + shadcn)에서 실행합니다.

```sh
npx shadcn@latest add <사이트 주소>/registry/<id>/theme.json
npx shadcn@latest add <사이트 주소>/registry/<id>/rules.json
npx shadcn@latest add <사이트 주소>/registry/<id>/status-badge.json   # 금융 도메인
npx shadcn@latest add <사이트 주소>/registry/<id>/price-text.json     # 금융 도메인
```

파일을 직접 복사해도 됩니다. 이때는 전역 CSS에서 테마 파일을 불러와야 합니다. `src/app/globals.css` 기준으로는 다음과 같습니다.

```css
@import "tailwindcss";
@import "../styles/theme.css";
```

자세한 절차(지워야 하는 shadcn 기본 블록 포함)는 생성된 `DESIGN.md`의 "설치" 절과 결과 화면의 "직접 복사해 설치할 때"에 있습니다.

![결과물 파일과 설치 명령](docs/images/export.png)

생성되는 파일:

| 경로 | 내용 |
|---|---|
| `src/styles/theme.css` | 라이트·다크 의미 토큰과 Tailwind v4 `@theme` 연결 |
| `AGENTS.md` | 에이전트가 화면 코드를 쓸 때 따르는 규칙(토큰 표, 금지 사항, 검사 명령) |
| `DESIGN.md` | 사람이 읽는 설명(팔레트 표, 토큰 용도, 설치 방법) |
| `design-rules.json` | 검사 스크립트 설정(허용 토큰 목록, 규칙 등급) |
| `scripts/check-design-rules.mjs` | 규칙 검사 스크립트. 의존성 없이 Node만으로 실행 |
| `src/components/domain/status-badge.tsx` | 상태 배지(금융 도메인) |
| `src/components/domain/price-text.tsx` | 등락 표시(금융 도메인) |

### 4. 규칙 검사

대상 프로젝트에서 실행합니다. 에이전트가 화면을 만든 뒤 스스로 실행하도록 `AGENTS.md`에 명령이 적혀 있습니다.

```sh
node scripts/check-design-rules.mjs            # 사람용 출력
node scripts/check-design-rules.mjs --json     # JSON 출력
```

종료 코드는 error가 없으면 0, 있으면 1, 설정 오류면 2입니다. 아래는 이 저장소의 위반 예시 폴더(`packages/checker/fixtures/fail`)에 돌린 실제 출력의 앞부분과 마지막 줄입니다.

```
DS001.tsx:5:41    error  DS001  bg-blue-500 — Tailwind 기본 팔레트 색 대신 토큰을 쓰세요 (예: bg-primary)
DS001.tsx:6:32    error  DS001  text-red-600 — Tailwind 기본 팔레트 색 대신 토큰을 쓰세요 (예: text-primary)
...
46 problems (37 errors, 9 warnings) in 7 files. 7 files checked.
```

| 규칙 | 기본 등급 | 잡는 것 |
|---|---|---|
| `DS001` | error | Tailwind 기본 팔레트 색 (`bg-blue-500`) |
| `DS002` | error | 임의 색 값 (`bg-[#ffffff]`, `border-[1px_solid_red]`) |
| `DS003` | error | 토큰 목록에 없는 색 이름 (`bg-brand`) |
| `DS004` | warn | 색이 아닌 임의 값 (`p-[13px]`) |
| `DS005` | error | 인라인 style의 색 속성 |
| `DS006` | warn | 도메인 토큰을 도메인 컴포넌트 밖에서 직접 사용 |
| `DS007` | error | 대체 표시 없이 포커스 표시 제거 (`outline-none`) |

규칙 정의와 알려진 한계: [checker.md](agents/guides/domain/checker.md)

## 실행 방법

필요한 것:
- Node 24.2 이상 ([Volta](https://volta.sh)를 쓰면 `package.json`의 설정이 버전을 고정합니다)
- 로컬 PostgreSQL 17 실행 파일. macOS는 `brew install postgresql@17`. 다른 위치에 있으면 `PG_BIN` 환경변수로 폴더를 알려 줍니다
- Yarn은 저장소의 `.yarn/releases` 파일(4.12.0)을 쓰므로 따로 설치하지 않습니다

```sh
yarn install
yarn harness:setup                              # git 훅 연결
yarn db:start                                   # 로컬 Postgres (localhost:54329, 데이터는 .harness/pg)
cp apps/web/.env.example apps/web/.env.local    # 로컬 전용 값. 비밀 값 없음
yarn workspace @dsg/web db:migrate              # 스키마 적용
yarn workspace @dsg/web dev                     # http://localhost:3000
```

끝나면 `yarn db:stop`으로 DB를 내립니다.

### 검증 명령

| 명령 | 하는 일 |
|---|---|
| `yarn lint` / `yarn format` | Biome 검사 / 자동 수정 |
| `yarn typecheck` | TypeScript 검사 |
| `yarn test` | 단위 테스트 (core, checker, web) |
| `yarn workspace @dsg/web test:integration` | API·DB 통합 테스트. `yarn db:start`가 먼저 필요합니다 |
| `yarn e2e` | Playwright E2E. `yarn db:start`와 Chromium(`yarn playwright install chromium`)이 필요합니다 |
| `yarn build` | 전체 빌드 |
| `yarn harness:check` | 하네스 검사 (린트, 타입, 하네스 테스트, 생성물 일치, 이름·링크 검사, 스킬 구조) |
| `yarn check:examples` | 전후 비교 데모 측정 |

검증 단계 정의: [checks.md](agents/sensors/checks.md). 배포 절차(사람이 수행): [docs/deploy.md](docs/deploy.md)

## 전후 비교 데모

같은 요청을 "규칙 없는 프로젝트"와 "생성 결과물을 설치한 프로젝트"에서 AI 에이전트에게 시키고 같은 검사기로 재는 데모입니다. 두 프로젝트 골격과 측정 도구(`yarn check:examples`)는 준비돼 있고, **결과는 아직 측정하지 않았습니다.** 에이전트 세션을 돌리는 단계는 사람이 하며, 결과가 나오면 `examples/results/`의 실행 출력을 그대로 옮깁니다.

절차와 공정성 조건: [examples/README.md](examples/README.md)

## 구조

| 경로 | 역할 |
|---|---|
| `packages/core` | 생성 로직. 입력 검증, 팔레트, 토큰, 대비 검사와 보정, 결과물 문자열, 레지스트리 항목. Next.js와 DB를 모르는 순수 함수이고 의존성은 zod 하나입니다 |
| `packages/checker` | 규칙 검사 스크립트 원본(단일 `.mjs`)과 위반·통과 예시. core가 이 파일을 결과물에 그대로 넣습니다 |
| `apps/web` | Next.js App Router 앱. 생성기 화면, 생성·조회 API, 레지스트리 라우트, Drizzle 스키마 |
| `e2e` | Playwright 스펙. 시나리오 ID(`E2E-GEN-14` 등)로 요구사항과 연결됩니다 |
| `examples` | 전후 비교 데모용 프로젝트 두 개와 요청 문구 |
| `tools` | 하네스 검사, 로컬 DB, 데모 측정, 배포 전 확인 스크립트 |
| `agents/guides` | 기획(`domain/`), 코드·UI 규칙, 작업 방식, 안전, 리뷰, 보안 점검 |
| `agents/sensors` | 검증 단계, 테스트 작성 규칙, 커버리지, 환경 정책(의존성, 키, DB, 배포) |
| `.claude`, `.agents`, `.codex` | 훅, 스킬, 서브에이전트. Codex용 사본은 `yarn sync:agents`로 만듭니다 |
