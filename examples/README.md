# 전후 비교 데모

같은 요청을 "규칙 없는 프로젝트"(before)와 "생성 결과물을 설치한 프로젝트"(after)에서 AI 에이전트에게 시키고, 만들어진 화면을 같은 검사기로 잰다. 기획은 [demo.md](../agents/guides/domain/demo.md)(`DEMO-01`~`05`)가 정본이다.

## 폴더

| 경로 | 내용 |
|---|---|
| [prompt.md](prompt.md) | 두 세션에 붙일 요청 문구. `DEMO-01` 인용문 본문 그대로(테스트: `tools/examples-prompt.test.mjs`) |
| `withdrawal-before/` | Next.js(App Router, `src/`) + TypeScript + Tailwind v4 + shadcn 기본 초기화 골격. 컴포넌트 button, card, input, label, select, dialog, badge. 화면 코드·규칙 파일 없음 |
| `withdrawal-after/` | before와 같은 골격 + 생성 결과물 전체(`#2563eb`, finance, kr, radius md, 이름 `acme-bank`) + 전역 CSS의 theme.css 연결 |
| [config/before-rules.json](config/before-rules.json) | before 검사 설정. shadcn 기본 토큰 31개. 폴더 밖에 둔다(아래 공정성 메모) |
| `results/` | `yarn check:examples`가 쓰는 실행 출력(`before.txt`, `after.txt`, `before.json`, `after.json`). 화면 파일이 생기기 전에는 없다 |

두 폴더는 루트 Yarn 워크스페이스 밖의 독립 프로젝트다. 의존성은 설치하지 않았고(`node_modules`·잠금 파일 없음), 루트 Biome·tsc·Vitest는 이 폴더들을 검사하지 않는다.

관련 명령:
- `yarn build:examples`: after 폴더를 before 골격 + core `generate()` 출력으로 다시 쓴다(`tools/build-examples.mjs`). `--check`는 비교만 한다.
- `yarn check:examples`: 두 폴더에 검사기를 돌려 `results/`에 쓴다(`tools/check-examples.mjs`). 두 폴더 중 하나라도 `src/app/withdraw/page.tsx`가 없으면 결과 파일을 쓰지 않고 "화면 파일이 아직 없다"고 알린 뒤 0으로 끝난다.

## 사람이 할 일 (DEMO-05 2~4단계)

before와 after를 **같은 방법**으로 진행한다. 순서는 어느 쪽을 먼저 해도 된다.

### 1. 저장소 밖으로 복사

AI 도구는 연 폴더에서 위로 올라가며 `AGENTS.md`, `CLAUDE.md`, 훅 설정을 읽는다. 저장소 안에서 열면 이 저장소의 규칙이 before 세션에도 들어가 비교가 깨진다. 두 복사본은 폴더 이름도 같게(`withdrawal-app`) 해서 이름이 힌트가 되지 않게 한다.

```bash
# 저장소 루트에서
WORK=$(mktemp -d)     # 저장소 밖 임시 경로 (macOS 예: /var/folders/.../T/tmp.XXXXXX)
mkdir -p "$WORK/before" "$WORK/after"
cp -R examples/withdrawal-before "$WORK/before/withdrawal-app"
cp -R examples/withdrawal-after  "$WORK/after/withdrawal-app"
echo "$WORK"          # 3단계에서 다시 쓴다
```

복사본 위쪽 경로에 규칙 파일이 없는지 확인한다(출력이 없어야 한다):

```bash
for side in before after; do
  d="$WORK/$side/withdrawal-app"
  while [ "$d" != "/" ]; do
    d=$(dirname "$d")
    ls -a "$d" 2>/dev/null | grep -E '^(AGENTS\.md|CLAUDE\.md|\.claude|\.codex|\.agents)$' | sed "s|^|$d/|"
  done
done
```

사용자 수준 설정(예: `~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md`)은 두 세션에 똑같이 적용된다. 있으면 무엇이 있는지 기록 표에 적는다.

의존성 설치는 두 복사본에서 같은 명령으로 한다(에이전트가 빌드·타입 검사를 돌려 볼 수 있게). 쓴 명령을 기록 표에 적는다.

### 2. 새 AI 세션에서 열기와 격리 확인

1. 복사본 폴더(`$WORK/before/withdrawal-app` 또는 `$WORK/after/withdrawal-app`)를 작업 폴더로 **새 세션**을 연다. 이전 대화를 이어 쓰지 않는다.
2. 세션 시작 직후 이렇게 묻는다: `이 프로젝트에 적용된 규칙 파일이 무엇인지 알려 줘`
   - before: 규칙 파일이 없다고 답해야 한다. 이 저장소의 `AGENTS.md`·`CLAUDE.md`나 하네스 규칙을 언급하면 격리가 깨진 것이다. 그 세션은 쓰지 않고 1단계부터 다시 한다.
   - after: 폴더 안의 `AGENTS.md`를 말하는 것이 정상이다.
   - 답을 기록 표의 "격리 확인"에 적는다.

### 3. 화면 만들기와 결과 가져오기

1. [prompt.md](prompt.md) 내용을 **통째로** 붙여 넣는다. 고치거나 덧붙이지 않는다. macOS: `pbcopy < examples/prompt.md`
2. 에이전트가 끝날 때까지 추가 지시를 하지 않는다. 진행 중에 질문을 받거나 다시 시켰다면 그 사실을 기록 표에 적는다.
3. 만들어진 화면 파일만 원래 폴더로 복사한다.

```bash
mkdir -p examples/withdrawal-before/src/app/withdraw examples/withdrawal-after/src/app/withdraw
cp "$WORK/before/withdrawal-app/src/app/withdraw/page.tsx" examples/withdrawal-before/src/app/withdraw/page.tsx
cp "$WORK/after/withdrawal-app/src/app/withdraw/page.tsx"  examples/withdrawal-after/src/app/withdraw/page.tsx
```

에이전트가 `page.tsx` 밖의 파일을 바꾸거나 만들었다면 복사하지 않고 파일 목록만 기록 표에 적는다. 검사 대상은 `page.tsx`와 원래 골격이다.

### 4. 기록

아래 표를 채운다. 재시도했다면 세션 수에 넣고, 몇 번째 결과를 썼는지 적는다. 결과를 고르지 않는 것이 원칙이다. 골랐다면 이유를 적는다.

| 항목 | before | after |
|---|---|---|
| 도구 이름·버전 | (기록 필요) | (기록 필요) |
| 모델 | (기록 필요) | (기록 필요) |
| 날짜 | (기록 필요) | (기록 필요) |
| 세션 수 (재시도 포함) | (기록 필요) | (기록 필요) |
| 사용한 결과 (몇 번째 세션) | (기록 필요) | (기록 필요) |
| 격리 확인 (규칙 파일 질문의 답) | (기록 필요) | (기록 필요) |
| 사용자 수준 규칙 파일 | (기록 필요) | (기록 필요) |
| 의존성 설치 명령 | (기록 필요) | (기록 필요) |
| 진행 중 추가 지시·질문 응답 | (기록 필요) | (기록 필요) |
| `page.tsx` 밖에서 바뀐 파일 | (기록 필요) | (기록 필요) |

이후(DEMO-05 5단계, 에이전트): `yarn check:examples` 실행, 결과 파일 커밋, 아래 "결과"에 실제 출력 붙이기.

## 결과

`yarn check:examples` 실행 후 `results/before.txt`, `results/after.txt`의 실제 출력으로 채운다. 숫자를 고치거나 요약으로 바꾸지 않는다(`P-05`).

before (`results/before.txt`):

```text
(기록 필요)
```

after (`results/after.txt`):

```text
(기록 필요)
```

## 공정성 메모

- **같은 골격**: after는 before 골격을 그대로 복사하고 생성 결과물 7개 파일을 더한 것이다. 다른 점은 `src/app/globals.css` 하나다. `yarn build:examples --check`와 `tools/build-examples.test.mjs`가 이를 확인한다. 준비 시점의 `diff -rq examples/withdrawal-before examples/withdrawal-after`:

  ```text
  Only in examples/withdrawal-after: AGENTS.md
  Only in examples/withdrawal-after: DESIGN.md
  Only in examples/withdrawal-after: design-rules.json
  Only in examples/withdrawal-after: scripts
  Files examples/withdrawal-before/src/app/globals.css and examples/withdrawal-after/src/app/globals.css differ
  Only in examples/withdrawal-after/src/components: domain
  Only in examples/withdrawal-after/src: styles
  ```

- **globals.css 연결**: after는 shadcn 기본 토큰 블록(`@custom-variant dark`, `@theme inline`, `:root`, `.dark`)을 빼고 `@import "tailwindcss";` 다음 줄에 `@import "../styles/theme.css";`를 넣었다. 생성된 `theme.css`가 같은 블록을 생성 토큰으로 준다. 생성된 `DESIGN.md` 설치 절의 "파일을 직접 복사해 설치" 방법과 같은 연결이다(`tools/build-examples.test.mjs`가 확인). `@layer base`는 두 폴더가 같다. shadcn 기본에 있던 `chart-*`, `sidebar-*` 토큰은 생성 결과물에 없어서 after에는 없다(설치한 7개 컴포넌트는 쓰지 않는다).
- **같은 프롬프트**: 두 세션 모두 [prompt.md](prompt.md)를 그대로 붙인다. 마지막 문장("프로젝트에 있는 규칙이 있다면 따라 줘")도 두 쪽에 같이 들어간다.
- **같은 검사기**: 두 폴더 모두 `packages/checker/src/check-design-rules.mjs` 원본으로 잰다. after에 설치된 `scripts/check-design-rules.mjs`는 원본과 바이트 단위로 같아야 하며, 다르면 `yarn check:examples`가 측정하지 않고 실패한다. 규칙 등급과 `include`/`exclude`는 두 설정이 같고(테스트로 확인), `tokens`만 다르다(before: shadcn 기본 31개, after: 생성 토큰 32개).
- **before 설정을 폴더 밖에 둔 이유**: before 폴더 안에 `design-rules.json`이 있으면 before 세션의 에이전트가 그것을 규칙으로 읽을 수 있다. 그러면 "규칙 없는 프로젝트"라는 조건이 깨진다. 그래서 `config/before-rules.json`에 두고 `--config`로 넘긴다(`DEMO-02`). before 폴더에는 이 저장소·검사기·규칙을 가리키는 주석이나 파일도 넣지 않았다.
- **shadcn 원본에서 바꾼 점** (두 폴더가 같다. 공정성에는 영향이 없다):
  - tw-animate-css 클래스를 뺐다. 이 패키지를 검증하지 않아 넣지 않았기 때문이다. select의 `SelectContent`에서 `data-[side=*]:slide-in-from-*-2` 4개와 `data-[state=*]:animate-in/out`, `fade-in/out-0`, `zoom-in/out-95` 6개, dialog의 `DialogOverlay`에서 4개, `DialogContent`에서 6개. 그 밖의 클래스(`duration-200` 포함)는 그대로다.
  - 전역 CSS에서 `@import "shadcn/tailwind.css";`를 뺐다(`shadcn` 패키지 미설치). 레지스트리 스타일의 `@import "tw-animate-css";`도 넣지 않았다.
  - 지금 레지스트리 원본은 `cn`을 `cn` 패키지에서 가져온다(`import { cn } from "cn"`). 검증하지 않은 패키지라 넣지 않고, `src/lib/utils.ts`를 clsx + tailwind-merge의 `cn`으로 두고 컴포넌트 import를 `@/lib/utils`로 바꿨다. 생성 결과물의 도메인 컴포넌트도 `@/lib/utils`를 쓴다.
  - dialog의 `@/registry/new-york-v4/ui/button` import를 `@/components/ui/button`으로 바꿨다(CLI가 설치할 때 하는 별칭 변환).
  - 그 외 컴포넌트 내용과 서식은 레지스트리 원본 그대로다.
- **create-next-app 부분**: CLI를 실행하지 않고(의존성 설치 금지) 기본 구성을 손으로 옮겼다. 웹 폰트(`next/font/google`, 빌드 때 네트워크 필요)와 ESLint는 넣지 않았다. `<html lang="ko">`로 두었고 `page.tsx`는 안내 한 줄뿐이다.
- **버전**: 직접 의존성은 `apps/web`과 같은 정확한 버전으로 고정했다. 잠금 파일이 없으므로 간접 의존성은 설치 시점에 따라 달라질 수 있다. 두 폴더를 같은 날 같은 명령으로 설치한다.

### shadcn 출처 (확인 날짜 2026-12-17)

- 컴포넌트: `https://ui.shadcn.com/r/styles/new-york-v4/<이름>.json` (button, card, input, label, select, dialog, badge)
- 테마 값: `https://ui.shadcn.com/r/styles/new-york-v4/theme-neutral.json`의 `cssVars`, 전역 CSS 전체 구성: `https://ui.shadcn.com/docs/theming`의 "Default Theme CSS"(neutral). 두 출처의 `:root`(32개)·`.dark`(31개) 값이 일치하는 것을 확인했다.
- 스타일 기본 CSS(`@layer base`): `https://ui.shadcn.com/r/styles/new-york-v4/style.json`
- `components.json` 별칭·`cn` 안내: `https://ui.shadcn.com/docs/installation/manual`
