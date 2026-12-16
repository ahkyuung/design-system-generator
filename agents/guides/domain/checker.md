# 규칙 검사 (CHK, DS)

대상 프로젝트의 JSX/TSX에서 디자인 규칙 위반을 찾는 스크립트. 구현 위치: `packages/checker/src/check-design-rules.mjs` (단일 파일). 생성 결과물의 `scripts/check-design-rules.mjs`는 이 파일과 **바이트 단위로 같아야** 한다(core 빌드 시 문자열로 임베드).

## CHK-01. 실행 방법

```bash
node scripts/check-design-rules.mjs [--cwd <dir>] [--config <path>] [--json]
```

| 옵션 | 기본값 | 뜻 |
|---|---|---|
| `--cwd` | 현재 폴더 | 검사할 프로젝트 루트 |
| `--config` | `<cwd>/design-rules.json` | 설정 파일(`OUT-05`) |
| `--json` | 꺼짐 | 사람용 출력 대신 JSON 출력 |

설정 파일이 없으면 기본 설정(모든 규칙 기본 등급, `tokens` 비어 있음 → `DS003` 끔)으로 돌고 경고 한 줄을 출력한다.

설정 파일에 올 수 있는 키는 `version`, `include`, `exclude`, `tokens`, `rules`, `$schema`다. 그 밖의 키는 형식 오류로 본다(오타가 조용히 무시되지 않게). `$schema`는 생성기가 넣지 않지만(`OUT-05`), 사용자가 편집기용으로 적을 수 있으므로 허용한다.

## CHK-02. 무엇을 읽나

파일마다 다음 위치의 문자열을 추출한다. AST 파서 없이 정규식과 간단한 토크나이저로 처리한다(`CHK-07`).
- `className="..."`, `className='...'`, `className={'...'}`, ``className={`...`}``(템플릿의 고정 부분)
- `cn(...)`, `clsx(...)`, `cva(...)` 안의 문자열 리터럴
- `style={{ ... }}` 객체의 키와 값

추출한 클래스 문자열은 공백으로 나눠 클래스 단위로 검사한다. 각 위반은 파일 경로와 줄·열 번호를 가진다.

### 주석과 글자 구분
주석(`//`, `/* */`, JSX `{/* */}`) 안의 클래스는 검사하지 않는다. JSX 글자와 정규식 리터럴을 주석으로 잘못 보지 않도록 다음처럼 판단한다.
- 파일 끝까지 `*/`가 없는 `/*`는 주석이 아니라 글자다(`<p>src/* files</p>`).
- 글자와 `:` 바로 뒤의 `//`는 주소의 일부다(`https://x.io`).
- `(`, `,`, `=`, `:`, `[`, `!`, `&`, `|`, `?`, `{`, `;` 뒤의 `/`는 같은 줄에서 닫히면 정규식 리터럴로 읽고, 그 안의 `//`·`/*`는 주석이 아니다(`/^https?:\/\//`). 이름·`)`·`]`·`}`·`>` 뒤의 `/`는 나눗셈이나 닫는 태그다.
- 파일 끝까지 닫히지 않는 템플릿 리터럴을 연 백틱은 JSX 글자 속 백틱으로 보고 글자로 다시 읽는다(최대 4회).
- 파일이 BOM으로 시작하면 BOM을 떼고 줄·열을 센다.

### 짝이 맞지 않는 괄호
`className={`·`cn(` 등의 괄호 짝을 파일 끝까지 찾지 못하면 그 범위는 버리고 다음 위치로 넘어간다. 그 뒤의 범위는 실패한 읽기가 이미 찾은 괄호 짝으로 정한다(파일을 다시 읽지 않는다). 앞에서 읽은 범위 안에서 다시 나온 `className`·`cn(`은 따로 읽지 않는다(바깥 범위가 그 문자열을 이미 담았다).

### 변형 접두사
`hover:`, `focus:`, `dark:`, `md:`, `group-hover:`, `data-[state=open]:` 같은 접두사는 떼고 남은 유틸리티를 검사한다. 위반 메시지에는 원래 클래스 전체를 보여준다. 접두사가 여러 겹이어도 모두 뗀다. `!`(important) 접두사도 뗀다.

## CHK-03. 규칙

| ID | 기본 등급 | 잡는 것 | 예 (위반) | 대신 |
|---|---|---|---|---|
| `DS001` | error | Tailwind 기본 팔레트 색 유틸리티 | `bg-blue-500`, `text-gray-700`, `border-red-200` | `bg-primary`, `text-muted-foreground` |
| `DS002` | error | 임의 색 값 | `bg-[#ffffff]`, `text-[rgb(0,0,0)]`, `border-[oklch(...)]`, `bg-[var(--brand)]`가 아닌 색 리터럴 | 토큰 유틸리티 |
| `DS003` | error | 토큰 목록에 없는 색 이름 | `bg-brand`, `text-primary-500` (`tokens`에 없음) | 생성된 토큰 |
| `DS004` | warn | 색이 아닌 임의 값 | `p-[13px]`, `rounded-[7px]`, `w-[317px]` | 스케일 값, `rounded-lg` |
| `DS005` | error | 인라인 style의 색 속성 | `style={{ color: '#333' }}`, `backgroundColor`, `borderColor`, `fill`, `stroke`, `background` | 토큰 유틸리티. CSS 변수 주입(`{'--primary': ...}`)은 허용 |
| `DS006` | warn | 도메인 토큰 직접 사용 | `text-price-up`, `bg-status-success`를 `src/components/domain/` 밖에서 사용 | `<PriceText>`, `<StatusBadge>` |
| `DS007` | error | 포커스 표시 제거 | 한 클래스 묶음에 `outline-none`(또는 `focus:outline-none`)이 있는데 `focus-visible:ring*` / `focus-visible:outline*`이 없음 | `focus-visible:ring-2 focus-visible:ring-ring` |

색 유틸리티 판정 대상 접두사: `bg-`, `text-`, `text-shadow-`, `border-`(방향 포함 `border-t-` 등), `ring-`, `ring-offset-`, `outline-`, `divide-`, `fill-`, `stroke-`, `from-`, `via-`, `to-`, `shadow-`, `accent-`, `caret-`, `decoration-`, `placeholder-`.
투명도 접미사(`bg-primary/50`)는 떼고 판정한다. `bg-transparent`, `bg-current`, `text-inherit`, `bg-white`, `bg-black`은 허용한다(`bg-white`/`bg-black`은 `DS001` 예외, 단 AGENTS.md에서 권장하지 않음). `text-shadow-`는 크기 값(`2xs`, `xs`, `sm`, `md`, `lg`, `none`)이 아니면 색으로 본다(`text-shadow-red-500` → `DS001`).

### DS002 세부
- 임의 값 전체가 색 리터럴(hex, `rgb()`·`oklch()` 등 색 함수, CSS 색 이름)이면 `DS002`다.
- 색 유틸리티 접두사의 임의 값과 색 속성(`color`, `background`, `border`, `outline`, `shadow`, `fill`, `stroke`, `decoration`, `caret`, `accent`가 이름에 든 속성)의 임의 속성은 값을 낱말로 나눠 CSS 색 이름을 찾는다: `border-[1px_solid_red]`, `bg-[image:linear-gradient(red,blue)]`, `[border:1px_solid_tan]` → `DS002`.
- 낱말로 보지 않는 것: 따옴표 안 글자(`content-['red']`), `url(...)` 안(`bg-[url('http://x/#fff')]`의 `#fff`도 색이 아님), CSS 변수 이름(`var(--red)`), 함수 이름(`tan(`), 다른 이름에 이어 붙은 조각(`red-500`).
- 색 유틸리티가 아닌 임의 값(`grid-cols-[red_tan]`, `w-[calc(tan(45deg)*10px)]`)은 낱말을 보지 않는다. 이 경우는 `DS004`다.

### DS007 세부
`focus-visible:` 변형이 붙은 `ring*`·`outline*` 유틸리티가 있으면 대체 표시로 인정한다. 단 다음은 그것만으로는 보이는 표시를 만들지 않으므로 인정하지 않는다(투명도 접미사를 뗀 뒤 판정).
- `ring-0`, `ring-inset`, `ring-transparent`, `ring-offset-*`(`ring-offset-2`, `ring-offset-background` 등)
- `outline-0`, `outline-transparent`, `outline-offset-*`, `outline-none`, `outline-hidden`

예: `outline-none focus-visible:ring-0`, `outline-none focus-visible:ring-offset-2` → `DS007`. `outline-none focus-visible:ring-2 focus-visible:ring-offset-2` → 통과.

## CHK-04. 중복 보고

한 클래스가 여러 규칙에 걸리면 하나만 보고한다.
- `DS002`와 `DS004`가 겹치면(`bg-[#fff]`는 임의 값이기도 함) **`DS002`만** 보고
- `DS001`과 `DS003`이 겹치면 **`DS001`만** 보고

## CHK-05. 출력

사람용:
```
src/app/withdraw/page.tsx:42:18  error  DS001  bg-blue-500 — Tailwind 기본 팔레트 색 대신 토큰을 쓰세요 (예: bg-primary)
src/app/withdraw/page.tsx:57:9   warn   DS004  p-[13px] — 임의 값 대신 스케일 값을 쓰세요

2 problems (1 error, 1 warning) in 1 file. 34 files checked.
```

`--json`:
```json
{
  "version": 1,
  "filesChecked": 34,
  "summary": { "error": 1, "warn": 1 },
  "violations": [
    { "rule": "DS001", "severity": "error", "file": "src/app/withdraw/page.tsx", "line": 42, "column": 18, "value": "bg-blue-500", "message": "..." }
  ]
}
```
위반은 파일 경로 → 줄 → 열 순서로 정렬한다(`P-01`).

사람용 출력에서 파일 경로와 값(`value`)의 터미널 제어 문자(U+0000~U+001F, U+007F~U+009F)는 `\xNN`(소문자 16진수)으로 바꿔 쓴다. 파일 이름이나 소스에 든 ESC 시퀀스가 터미널을 조작하지 못하게 하려는 것이다. `--json`은 JSON 문자열 이스케이프(`\u001b`)가 같은 일을 한다.

## CHK-06. 종료 코드

| 코드 | 조건 |
|---|---|
| 0 | error 없음 (warn만 있어도 0) |
| 1 | error 1개 이상 |
| 2 | 설정 파일 형식 오류(중괄호 확장 상한 초과 포함), 잘못된 옵션 |

## CHK-07. 제약

- 파일 하나, **Node 내장 모듈만** (`node:fs`, `node:path`, `node:process`, `node:url`). npm 의존성 금지(`P-04`).
- Node 20 이상에서 동작한다(대상 프로젝트 기준).
- 네트워크 접근 금지. glob은 내장 구현(`**`, `*`, `{a,b}`만 지원)을 쓴다.
- `node_modules`, `.next`, `dist`, `build`, `.git` 폴더는 이름이 같으면 어느 깊이에서든 항상 제외(`.git`은 JSX가 없는데 크기만 커서 뺀다).
- 심볼릭 링크는 파일이든 폴더든 따라가지 않는다(검사 대상에서 빠진다). 프로젝트 밖을 읽거나 순환 링크에서 멈추지 않게 하려는 것이다.
- 악의적이거나 망가진 입력에서도 실행 시간이 파일 크기에 거의 비례하도록 상한을 둔다.
  - `include`·`exclude`의 glob 하나가 중괄호 확장으로 **256개**를 넘으면 설정 형식 오류(종료 코드 2)다(`{a,b}`를 20번 이으면 100만 개가 된다).
  - **1 MiB**(1,048,576 bytes)를 넘는 파일은 검사하지 않고 stderr에 `경고: <경로>은 1 MiB(…)를 넘어 검사하지 않았습니다 (<크기> bytes)` 한 줄을 남긴다. 조용히 빼지 않는다. 이 파일은 `filesChecked`에 세지 않고 종료 코드에 영향을 주지 않는다.
  - 짝 없는 `className={`·`cn(`·`style={{`가 많아도 파일을 다시 읽지 않는다(CHK-02 "짝이 맞지 않는 괄호").

## 알려진 한계

정규식과 간단한 토크나이저로 추출하므로(AST 없음) 다음은 잡지 못하거나 잘못 잡는다. 고치면 다른 경우가 깨지는 것들이라 그대로 둔다.
- 일반 문자열 안의 `className='…'`(예: `const html = "<div className='bg-red-500'>"`)도 클래스로 읽는다(거짓 양성).
- CSS 모듈 `styles['bg-red-500']`, `utils.cn(...)`·`twMerge(...)`·`tv(...)` 같은 다른 이름의 클래스 함수는 읽지 않는다(거짓 음성). `cn`·`clsx`·`cva`는 앞에 `.`이 없을 때만 읽는다.
- 한 줄의 JSX 글자에 `/* … */`가 짝을 이루면 그 사이를 주석으로 본다. 주소가 아닌 JSX 글자 속 `//`(`<p>a // b</p>`)는 그 줄 끝까지 주석으로 본다.
- `return /re/`처럼 키워드 뒤의 정규식 리터럴은 정규식으로 보지 않는다. 그 안에 `//`가 있으면 줄 끝까지 주석으로 본다.
- 짝 없는 괄호가 있으면 그 뒤에서 실패한 읽기가 문자열·템플릿 글자로 본 곳의 `className`·`cn(`은 검사하지 않는다(거짓 음성). 짝 없는 괄호는 문법 오류이거나, 정규식 리터럴 속 괄호처럼 토크나이저가 잘못 읽은 경우다.
- Tailwind v4의 `inset-shadow-*`, `inset-ring-*`, `drop-shadow-*` 색 유틸리티는 색 유틸리티 접두사에 없어 `DS001`·`DS003`으로 잡지 않는다.
- `DS007`은 색만 정하는 `focus-visible:ring-ring`(두께 없음)도 대체 표시로 인정한다.

## Fixture

`packages/checker/fixtures/pass/DS00x.tsx`, `fixtures/fail/DS00x.tsx`를 규칙마다 둔다. 이 폴더는 Biome 검사에서 제외한다.

## 테스트 기준
- 규칙 7개 각각 pass fixture 0건, fail fixture 1건 이상
- 변형 접두사(`hover:`, `dark:`, `md:`)가 붙은 위반 감지
- `DS002`·`DS004` 중복 시 `DS002`만
- 종료 코드 0/1/2
- `--json`, `--cwd` 동작
- core 결과물의 `scripts/check-design-rules.mjs`가 원본과 동일
- JSX 글자 속 닫히지 않은 `/*`, 주소의 `//`, 정규식 리터럴 속 `//`, 짝 없는 백틱이 뒤의 클래스를 가리지 않음
- 합성 임의 값 속 색 이름은 `DS002`, `url()` 속 `#fff`와 색이 아닌 유틸리티의 낱말은 `DS002`가 아님
- `DS007` 예외(`ring-0`, `ring-offset-*`, `ring-transparent`, `outline-0`, `outline-transparent` 등)
- 사람용 출력의 제어 문자 이스케이프, BOM 파일의 열 번호
- `'<div className={'.repeat(50000)` 등 악의적 입력이 1초 안, `include: ['{a,b}'.repeat(20)]`는 설정 오류, 1 MiB 초과 파일은 경고와 함께 건너뜀
- `$schema` 키 허용, 항상 제외 폴더(`node_modules`, `.next`, `dist`, `build`, `.git`), 심볼릭 링크 미추적

## E2E 시나리오

없음. 검사 스크립트는 화면이 없는 CLI다. fixture 기반 단위 테스트와 실행 결과 첨부로 검증한다. 생성기 화면이 규칙을 지키는지(`WEB-07`)는 `yarn test`가 도는 `apps/web/src/test/designRules.test.ts`가 checker 원본을 자식 프로세스로 `apps/web`에 실행해 확인한다(로컬 검증 ①과 CI `harness-check` 작업의 `yarn test` 단계).
