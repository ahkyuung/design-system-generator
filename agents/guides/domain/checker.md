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

색 유틸리티 판정 대상 접두사: `bg-`, `text-`, `border-`(방향 포함 `border-t-` 등), `ring-`, `ring-offset-`, `outline-`, `divide-`, `fill-`, `stroke-`, `from-`, `via-`, `to-`, `shadow-`, `accent-`, `caret-`, `decoration-`, `placeholder-`.
투명도 접미사(`bg-primary/50`)는 떼고 판정한다. `bg-transparent`, `bg-current`, `text-inherit`, `bg-white`, `bg-black`은 허용한다(`bg-white`/`bg-black`은 `DS001` 예외, 단 AGENTS.md에서 권장하지 않음).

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

## CHK-06. 종료 코드

| 코드 | 조건 |
|---|---|
| 0 | error 없음 (warn만 있어도 0) |
| 1 | error 1개 이상 |
| 2 | 설정 파일 형식 오류, 잘못된 옵션 |

## CHK-07. 제약

- 파일 하나, **Node 내장 모듈만** (`node:fs`, `node:path`, `node:process`, `node:url`). npm 의존성 금지(`P-04`).
- Node 20 이상에서 동작한다(대상 프로젝트 기준).
- 네트워크 접근 금지. glob은 내장 구현(`**`, `*`, `{a,b}`만 지원)을 쓴다.
- `node_modules`, `.next`, `dist`, `build`는 항상 제외.

## Fixture

`packages/checker/fixtures/pass/DS00x.tsx`, `fixtures/fail/DS00x.tsx`를 규칙마다 둔다. 이 폴더는 Biome 검사에서 제외한다.

## 테스트 기준
- 규칙 7개 각각 pass fixture 0건, fail fixture 1건 이상
- 변형 접두사(`hover:`, `dark:`, `md:`)가 붙은 위반 감지
- `DS002`·`DS004` 중복 시 `DS002`만
- 종료 코드 0/1/2
- `--json`, `--cwd` 동작
- core 결과물의 `scripts/check-design-rules.mjs`가 원본과 동일

## E2E 시나리오

없음. 검사 스크립트는 화면이 없는 CLI다. fixture 기반 단위 테스트와 실행 결과 첨부로 검증한다. 생성기 화면이 규칙을 지키는지(`WEB-07`)는 CI에서 스크립트를 직접 실행해 확인한다.
