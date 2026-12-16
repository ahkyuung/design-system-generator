# 구조

> 활성 조건: 앱 패키지는 첫 계획 태스크(모노레포 세팅) 이후 생긴다. 그 전에는 하네스 부분만 있다.

## 1. 전체 배치

```
AGENTS.md, CLAUDE.md        # 지도, Claude 입구
agents/guides/               # 무엇을 어떻게 만드나 (기획, 코드·UI 규칙, 작업 방식)
agents/sensors/              # 어떻게 확인하나 (검증, 테스트 작성, 실행 환경 정책)
.claude/                     # 훅(jev), 스킬, 서브에이전트, 설정
.agents/, .codex/            # Codex용 생성물 (yarn sync:agents, 직접 수정 금지)
tools/                       # 하네스 스크립트 (검사, eval, Preview 점검)
docs/                        # 사람이 따라 할 절차 (배포: docs/deploy.md)
.githooks/                   # git 훅 (yarn harness:setup 으로 연결)
.github/                     # PR·이슈 템플릿, CI (원격 저장소가 생기면 사용)

apps/web/                    # Next.js 앱
packages/core/               # @dsg/core — 생성 로직
packages/checker/            # @dsg/checker — 규칙 검사 스크립트
e2e/<도메인>/                 # Playwright 스펙 (공용 헬퍼 e2e/_support/, 설정 playwright.config.ts)
examples/                    # 데모 (워크스페이스 밖)
```

## 2. 의존 방향

```
apps/web ──▶ @dsg/core ──▶ zod
   │
   └──────▶ @dsg/checker (빌드 시 core가 원본 파일을 문자열로 포함)
e2e ──▶ apps/web(실행), @dsg/core(기대값 계산)
```

- Next.js는 설치된 버전의 문서를 기준으로 쓴다. 기억하는 API와 다를 수 있으므로 화면·라우트·설정을 고치기 전에 `node_modules/next/dist/docs/`의 해당 문서를 읽는다. `next dev`가 `apps/web/AGENTS.md`를 자동으로 만드는 기능은 꺼 두었다(`next.config.ts`의 `agentRules`, `experimental.agentUpgrade`). 에이전트 입구는 루트 `AGENTS.md` 하나다.
- `@dsg/core`는 순수 패키지다. 런타임 의존성은 입력 검증용 `zod` 하나만 허용한다([code/core-package.md](code/core-package.md)). Next.js, React, DB, Node 전용 API(`fs`, `crypto`)를 쓰지 않는다. 해시 함수처럼 환경마다 다른 것은 **주입**받는다.
- `@dsg/checker`는 Node 내장 모듈만 쓰는 단일 파일이다(`CHK-07`).
- `apps/web`만 DB와 네트워크를 안다.
- 역방향 import(core → web)는 금지. Biome·tsconfig 경로 설정으로 막고, 걸리면 구조를 다시 본다.

## 3. apps/web 안쪽

```
src/
  app/                    # 라우트만 (page.tsx, layout.tsx, route.ts). 로직을 두지 않는다
    api/design-systems/
    registry/[id]/[item]/
    (generator)/           # 생성기 화면 레이아웃(입력 폼 유지): page.tsx(/), design-systems/[id]/(결과), error.tsx
  features/<기능>/         # 화면 기능 단위: 컴포넌트, 훅, 상태, 상수 (generator, preview, report, export)
  components/ui/           # shadcn 원본 (CLI로 추가, 직접 수정 최소화)
  components/domain/       # StatusBadge, PriceText (core 템플릿과 같은 구현)
  server/                  # 서버 전용: db/(Drizzle), repositories, services, http/(오류·요청·응답 변환), env.ts, hash.ts
  lib/                     # 공용 유틸 (cn 등), api/(API 계약 타입)
  test/                    # 테스트 도구: 로컬 DB 주소·원격 거부, 테스트 DB 만들기(testDatabase.ts, 통합·E2E 공용), JSON 스키마 검증기, __fixtures__/(shadcn 스키마), integration/
drizzle/                   # drizzle-kit이 만든 마이그레이션 SQL (손으로 고치지 않음, Biome 제외)
```

- `server/`는 `import 'server-only'`로 클라이언트 번들에 섞이지 않게 한다.
- 라우트 핸들러는 입력 검증 → 서비스 호출 → 응답 변환만 한다. DB 접근은 `server/repositories`만.

## 4. 별칭

| 별칭 | 대상 |
|---|---|
| `@/*` | `apps/web/src/*` (앱 안에서만) |
| `@dsg/core`, `@dsg/checker` | 워크스페이스 패키지 |

패키지 안에서는 상대 경로를 쓴다. 상대 경로가 `../../..`보다 깊어지면 폴더 배치를 다시 본다.

## 5. 파일 배치 규칙
파일 나누기·이름 규칙은 [code/README.md](code/README.md)를 따른다.
