# jev — Claude Code 훅 계층

라우터·게이트·컴팩트 훅. 설계는 [docs/2026-12-16-harness-design.md](docs/2026-12-16-harness-design.md) §6-3, 등록은 [`.claude/settings.json`](../settings.json).
Node 24가 TypeScript를 바로 실행한다(타입 제거만, 빌드 없음). 의존성 없음 — Node 내장 모듈과 `fetch`만 쓴다.

## 훅

| 엔트리 (`src/`) | 이벤트 | 하는 일 |
|---|---|---|
| `router.ts` | UserPromptSubmit | 요청을 분류해 `additionalContext`로 주입. jev 모드: 종류·복잡도·권장 model/effort 1~3줄 + AGENTS.md 행 힌트. claude 모드: 판단 기준표. 8자 미만·슬래시 명령은 건너뜀. 외부로 나가는 것은 아래 "무엇이 어디로 나가는가" |
| `agent-route.ts` | PreToolUse `Agent\|Task` | `model`이 없으면 같은 세션의 jev 판정값(없으면 sonnet)으로 채움, opus + xhigh/max → high, 프롬프트에 "보고 첫 줄에 실제 모델 ID" 추가. `updatedInput`만 내고 권한 결정은 내지 않음 |
| `dependency-gate.ts` | PreToolUse `Bash` | npm·pnpm·bun 설치 → **deny**. `yarn add/up/dlx`, `npx`, `shadcn add` → npm 보안 권고 API로 심각도별 취약점 수, 7일 미만 공개 경고를 붙여 **ask**. 검사 실패는 "통과 아님"으로 표시. 전역 옵션(`yarn --cwd x add`, `npm --prefix x install`), `(…)`·`{ …; }`·`$(…)`·백틱 안, `bash -c`/`sh -c`·`eval` 인자, `corepack`·`yarnpkg`·`node .yarn/releases/*.cjs`도 해석한다. 끝까지 해석하지 못하면 ask. 훅 자체가 예외·12초 초과로 끝나면 ask(fail-closed) |
| `format.ts` | PostToolUse `Edit\|Write\|MultiEdit` | 바뀐 파일(ts/tsx/js/mjs/json/css)에 로컬 `biome check --write`. 실패 무시 |
| `compact-gate.ts` | PreCompact | `.harness/progress.json` + 최근 라우터 판정 20건 → `.harness/ledger.json` |
| `compact-restore.ts` | SessionStart `compact` | ledger 요약을 주입 |
| `session-start.ts` | SessionStart `startup\|resume` | 판정 모드 한 줄, `refactor/` 브랜치면 `agents/guides/refactoring/README.md` 안내 |
| `statusline.ts` | statusLine | `<branch> · jev:<mode> · <model> · ctx <pct>%` |

## 판정 모드

- **jev**: `JEV_API_KEY`가 있고 **`JEV_SEND_PROMPT=1`일 때만** TypeSafe Jev에 choice 질문 두 개(작업 종류, 복잡도)를 보내고(4초 제한), 결과를 `judge/rubric.ts`의 매핑으로 model/effort로 바꾼다. 오류·형식 오류·신뢰도 0.5 미만이면 claude 모드로 내려간다.
  엔드포인트와 요청 형식은 공식 문서로 아직 확인하지 못했다 → `src/judge/jev.ts`의 `callJev` 주석(TODO-verify). 그래서 키만으로는 보내지 않고 명시적 opt-in을 요구한다.
- **claude**: 키가 없거나 `JEV_SEND_PROMPT`가 `1`이 아니면 외부 호출 없이 기준표만 주입하고 세션 모델이 판단한다.
- `JEV_SEND_PROMPT`는 셸 환경변수에서만 읽는다(`.env.local`은 보지 않는다).
- 키 찾는 순서: 셸 환경변수 → 저장소 루트 `.env.local` → 없음. 로그에는 `hasKey`만 남는다([secrets.md](../../agents/sensors/environment/secrets.md)).
- 판정은 권고다. 강제는 effort 상한 하향 하나뿐이다.

## 무엇이 어디로 나가는가

| 훅 | 보내는 곳 | 보내는 내용 | 조건 |
|---|---|---|---|
| `router.ts` | `https://api.typesafe.ai/v1/systemone` (미확인 엔드포인트) | 사용자 요청 원문의 **앞 4000자**(비밀 값을 가린 뒤 자름), 판정 질문 두 개, `Authorization: Bearer <JEV_API_KEY>` | `JEV_API_KEY`가 있고 `JEV_SEND_PROMPT=1` |
| `dependency-gate.ts` | `https://registry.npmjs.org` (패키지 정보, 보안 권고 bulk API) | 설치하려는 패키지 이름·버전만 | `yarn add`·`npx` 등 설치 명령일 때 |

- 가리기(`src/lib/redact.ts`): 주소의 사용자정보(`scheme://user:pass@` → `scheme://[가림:접속정보]@`), `Bearer …`, `sk-`·`ghp_`/`gho_`/`ghu_`/`ghs_`/`ghr_`·`github_pat_` 토큰, `AKIA`/`ASIA` 키, JWT(`eyJ…`), PEM 블록, 이름에 `KEY`·`TOKEN`·`SECRET`·`PASSWORD`가 든 `이름=값`의 값. 가린 자리에는 종류만 남는다(`[가림:토큰]`). 형식이 알려진 비밀만 가리므로, 형식 없는 비밀 문장을 요청에 쓰면 그대로 나간다 — 비밀 값은 요청에 붙이지 않는다.
- 그 밖의 훅은 외부로 아무것도 보내지 않는다. 로그(`.harness/logs/`)에는 요청 본문과 키 값을 남기지 않는다.

## fail-open

모든 엔트리는 `lib/io.ts`의 `runHook`으로 실행된다. 예외가 나면 `.harness/logs/errors.jsonl`에 남기고 출력 없이 exit 0 — 작업을 막지 않는다.
예외는 `dependency-gate.ts` 하나다(fail-closed): 코드 예외나 12초(`GATE_DEADLINE_MS`, settings.json timeout 15초보다 짧게) 초과로 끝나면 통과가 아니라 "취약점 검사 실패 — 통과 아님" 문구와 함께 ask를 낸다. 의도된 차단은 그 훅의 deny/ask뿐이다.
실행 기록: `.harness/logs/<훅>.jsonl` (5MB 넘으면 `.1.jsonl`로 교체). 요청 본문과 키 값은 남기지 않는다.

## 테스트

```sh
yarn typecheck
node --test ".claude/jev/test/**/*.test.ts"   # 네트워크 없음: fetch는 주입한 가짜, 픽스처는 test/fixtures/
echo '{"prompt":"팔레트 생성에 무채색 처리 추가","session_id":"s"}' | node .claude/jev/src/router.ts   # 키가 있어도 JEV_SEND_PROMPT=1이 없으면 외부 호출 없음
echo '{"tool_name":"Bash","tool_input":{"command":"npm i lodash"}}' | node .claude/jev/src/dependency-gate.ts
```

## git 훅

`.githooks/` (`yarn harness:setup`으로 연결): `commit-msg`는 AI 저자 표시를 거부하고, `pre-commit`은 `tools/name-guard.mjs --staged`를 돌린다.
