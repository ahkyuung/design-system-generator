# 검증 사다리

"통과했다"는 말은 아래 명령의 실제 출력이 있을 때만 쓴다. 실패는 숨기지 않고 출력 그대로 보고한다.

## 1. 단계

| 단계 | 언제 | 명령 |
|---|---|---|
| ① 작업 단위 | 커밋할 때마다 | `yarn lint && yarn typecheck && yarn test` (바뀐 패키지만 돌릴 땐 `yarn workspace <pkg> test`) |
| ①-b 통합 테스트 | API·DB(`apps/web/src/app/**`, `apps/web/src/server/**`, `apps/web/drizzle/**`)를 바꿨을 때 | `yarn db:start && yarn workspace @dsg/web test:integration` (끝나면 `yarn db:stop`). 로컬 DB만, [data.md](environment/data.md) §1 |
| ② 새 E2E burn-in | 태스크 마지막 커밋 전, 새로 쓰거나 고친 스펙 | `yarn db:start && yarn e2e:burn-in <spec...>` ([e2e-common.md](test-authoring/e2e-common.md) §9). 한 번 빌드한 뒤 순차·병렬 반복 실행, `e2e/_support/`가 바뀌었으면 자동 3회(`--rounds`로 지정 가능) |
| ③ 범위 E2E | 태스크 마지막 커밋 전 | `yarn db:start && yarn test:e2e:scope` — 바뀐 파일(기준 `main`, `--base`로 변경)이 닿는 스펙만. `--list`는 고르기만 한다 |
| ④ 전체 E2E | 사용자가 명시할 때, CI | `yarn db:start && yarn e2e` (파일 하나는 `yarn e2e:file <path>`). 앱은 `next build && next start`로 3100 포트에 뜨고 실행마다 `dsg_e2e_<타임스탬프>` DB를 만들고 지운다([e2e-data.md](test-authoring/e2e-data.md)). `E2E_SKIP_BUILD=1`이면 이미 있는 빌드를 쓴다 |
| ⑤ 하네스 | 하네스 파일(AGENTS.md, agents/, .claude/, tools/)을 바꿨을 때 | `yarn harness:check` |
| ⑥ 의존성 감사 | 의존성을 바꿨을 때 | `yarn npm audit --all --recursive` |
| ⑦ Preview 점검 | Preview 배포가 뜬 뒤 (사람이 생성한 ID 필요) | `node tools/preview-check.mjs <Preview 주소> <id>` — GET만, 주소를 인자로 줄 때만 동작([docs/deploy.md](../../docs/deploy.md) §7) |

> 활성 조건: ①은 지금 돈다(`yarn test`는 Vitest로 `packages/*`와 `apps/web`의 단위 테스트를 실행, 통합 테스트는 빼고). ①-b는 로컬 Postgres가 있을 때 돈다. ②~④(E2E)는 T8부터 돈다(로컬 Postgres 필요, 끝나면 `yarn db:stop`). ⑤와 ⑥도 돈다.

## 2. `yarn harness:check`가 하는 일

1. Biome (`yarn lint`)
2. 타입 검사 (`yarn typecheck`) — 루트(훅, `vitest.config.ts`), E2E(`e2e/tsconfig.json`: `e2e/**`, `playwright.config.ts`)와 각 워크스페이스 패키지
3. 하네스 단위 테스트 (`yarn test:harness`) — `.claude/jev/test/`, `tools/**/*.test.mjs`
4. Codex 생성물 일치 (`yarn sync:agents --check`)
5. 이전 이름 검사 (`yarn name-guard`)
6. 문서 링크 검사 (`yarn doc-links`) — AGENTS.md 표와 문서 안 경로가 실제로 있는지
7. E2E 정적 검사 (`yarn e2e:lint`) — `covers:` 헤더, 금지 API, `test.only`
8. 스킬 구조 검사 (`yarn skill-evals --static`)

## 3. 결과 보고

```
검증
- yarn lint ✅ (0 errors)
- yarn typecheck ✅
- yarn test ✅ 42 passed
- yarn test:e2e:scope ❌ e2e/report/order.spec.ts › 행 순서 … (trace: test-results/…/trace.zip)
```

실패가 남은 채로 멈출 때는 원인 추정과 다음 단계를 함께 적는다. E2E 실패면 `e2e-heal` 스킬로 넘긴다.

## 4. CI

- 원격 저장소가 생기면 PR·push마다 `harness-ci.yml`이 `yarn harness:check`, `yarn test`, `yarn build`, 통합 테스트(①-b, Postgres 서비스 컨테이너 `localhost:54329`)를 돈다. 지금은 로컬 실행(①, ①-b, ⑤)이 정본이다.
- ④(전체 E2E)도 같은 워크플로의 `e2e` 작업에 있다(T8). GitHub에서는 아직 실행해 보지 않았다. 원격 생성 절차는 [docs/deploy.md](../../docs/deploy.md) §1, CI Secrets는 §5.
