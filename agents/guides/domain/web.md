# 생성기 화면 (WEB)

브랜드 색을 넣고 결과를 미리 보고 가져가는 화면. 구현 위치: `apps/web/src/app/` (Next.js App Router), 화면 컴포넌트는 `apps/web/src/features/` (입력·결과 조립 `generator/`, 미리보기·팔레트 `preview/`, 리포트 `report/`, 결과물·설치 `export/`).

## 화면 구성

```
┌──────────────────────────────────────────────────────────────┐
│ design-system-generator                                       │
├───────────────────────┬──────────────────────────────────────┤
│ 입력 (WEB-01)          │ 미리보기 (WEB-03)                      │
│  브랜드 색 [■][#2563eb] │  [라이트] [다크]  (나란히, 좁으면 위아래) │
│  이름 [acme-bank    ]  │  버튼·카드·입력·표 / StatusBadge·PriceText│
│  도메인 ○일반 ●금융     │  출금 화면 예시                          │
│  가격 관례 ●한국 ○글로벌 │                                        │
│  둥글기 ○없음○작게●보통○크게│ 팔레트 (WEB-04)                       │
│  [생성하기]            │ 대비 리포트 (WEB-05)                    │
│                       │ 결과물 파일 (WEB-06) [탭] [복사]          │
│                       │ 설치 명령 [npx shadcn add ...] [복사]    │
└───────────────────────┴──────────────────────────────────────┘
```

## WEB-01. 입력 폼

- 필드: 브랜드 색(색 선택기 + hex 텍스트 입력, 서로 동기화), 이름, 도메인(라디오), 가격 관례(라디오, **도메인이 금융일 때만 보임**), 둥글기(라디오)
- 검증은 `packages/core`의 같은 zod 스키마를 React Hook Form 리졸버로 쓴다. 서버와 화면이 같은 규칙을 쓴다.
- hex 입력에 붙여 넣을 때 앞뒤 공백은 자르고, `#`가 없으면 붙인다(`INPUT-01`의 엄격함은 API 쪽 규칙).
- 오류 메시지는 필드 아래에 글자로 보이고, 입력 요소와 `aria-describedby`로 연결한다.
- 기본값: 색 `#2563eb`, 이름 `my-design-system`, 도메인 금융, 관례 한국, 둥글기 보통.

## WEB-02. 생성과 공유 URL

- "생성하기" → `POST /api/design-systems` → 성공 시 `/design-systems/<id>`로 이동(브라우저 기록에 남김).
- `/design-systems/<id>`는 서버 컴포넌트에서 `GET`으로 결과를 받아 렌더링한다. 새로 고침이나 링크 공유로 같은 결과를 본다.
- 요청 중에는 버튼을 비활성화하고 "생성 중…"을 보여준다. 결과가 바뀌면 `aria-live="polite"` 영역에 "생성 완료: 대비 검사 N개 중 M개 통과"를 알린다.
- API 오류는 폼 위에 알림으로 보여준다(`IErrorResponse.message`).

## WEB-03. 미리보기

- 생성된 CSS 변수를 **미리보기 래퍼 요소에만** 적용한다. 래퍼의 `style`에 CSS 변수(`--primary` 등)만 주입하고 색 속성은 쓰지 않는다(이 화면 자체가 `DS005`를 통과해야 하므로).
- 다크 미리보기는 래퍼에 `dark` 클래스를 붙인 별도 영역이다. 앱 전체 테마와 무관하다.
- 보여줄 것: shadcn 버튼(기본·보조·외곽선·위험), 카드, 입력, 표, 그리고 금융일 때 `StatusBadge` 5종, `PriceText` 양수·음수·0, 출금 화면 축소 예시.
- 미리보기의 `StatusBadge`, `PriceText`는 core 템플릿과 같은 구현을 `apps/web` 안에 둔다. 두 구현이 어긋나지 않게 core 템플릿 문자열과 웹 컴포넌트의 클래스 목록을 비교하는 테스트를 둔다.

## WEB-04. 팔레트

팔레트마다 11단계 색 견본. 각 견본에 단계 이름, `oklch(...)`, hex를 글자로 표시한다. 색만 보여주지 않는다.

## WEB-05. 대비 리포트

표: 글자 토큰, 배경 토큰, 모드, 대비비, 기준, 결과(pass/adjusted/warn/fail을 **글자와 아이콘**으로), 보정 내용(from → to).
기본 정렬: fail → warn → adjusted → pass. 위에 요약 한 줄("38개 중 35 통과, 2 보정, 1 경고, 0 실패").

## WEB-06. 결과물과 설치

- 파일 탭(경로 이름), 탭마다 코드 보기와 복사 버튼. 복사하면 "복사됨"을 `aria-live`로 알린다.
- 설치 명령(`npx shadcn@latest add <URL>/registry/<id>/theme.json` 등)을 항목별로 보여주고 복사할 수 있다.
- 설치 명령 아래에 "직접 복사해 설치할 때" 안내를 둔다: 경로 그대로 복사, 전역 CSS에서 `@import "tailwindcss";` 다음 줄에 `theme.css`를 불러오는 줄(경로는 전역 CSS 위치에 따라 다르다는 것과 `src/app/globals.css` → `@import "../styles/theme.css";` 예), shadcn 기본 토큰 블록 삭제, (finance) 컴포넌트가 쓰는 `cn`·`class-variance-authority`, 검사 명령. 경로·명령 문자열은 core 상수를 쓴다(OUT-02). 내용은 `DESIGN.md` 설치 절(OUT-04 2)의 요약이다.
- 압축 파일 다운로드는 v0.1 범위 밖이다.

## WEB-07. 화면 자체의 규칙 준수

`node packages/checker/src/check-design-rules.mjs --cwd apps/web` 결과 error 0. 생성기 화면도 자기가 내보내는 규칙을 지킨다.

## WEB-08. 접근성과 반응형

- `@axe-core/playwright`로 라이트·다크 미리보기 상태 모두 위반 0
- 키보드만으로 입력 → 생성 → 파일 복사까지 가능, 포커스 표시가 항상 보임(`DS007`)
- 375px 폭에서 가로 스크롤 없음 (E2E 스크린샷 1장을 보고에 첨부)
- 앱 자체 테마는 시스템 설정을 따른다(`prefers-color-scheme`)

## 테스트 기준 (DONE-05)
`README.md`의 DONE-05 흐름 + 위 WEB-08 항목. E2E 스펙 위치는 `e2e/generator/`, 작성 규칙은 `agents/sensors/test-authoring/`.

## E2E 시나리오

작성 규칙: [e2e-generator.md](../../sensors/test-authoring/e2e-generator.md). 스펙 헤더 `covers:`에 아래 스펙 ID를 적는다.

| ID | 조건/행동 → 기대 결과 | 다루는 스펙 ID | 폴더 |
|---|---|---|---|
| `E2E-GEN-10` | 기본값 그대로 생성 → URL이 `/design-systems/<id>`, 상태 영역 "생성 완료", URL의 ID = API 응답 ID | WEB-02, DONE-05 | `e2e/generator/` |
| `E2E-GEN-11` | 생성 요청 중 → 버튼 비활성화와 "생성 중…" 표시 | WEB-02 | `e2e/generator/` |
| `E2E-GEN-12` | 공유 URL을 새 페이지로 열기 → 리포트 요약과 파일 탭 목록이 처음과 같음 | WEB-02, P-02, DONE-05 | `e2e/generator/` |
| `E2E-GEN-13` | API가 오류를 돌려줌(`page.route`로 500 응답) → 폼 위에 오류 알림, 입력값 유지 | WEB-02, API-07 | `e2e/generator/` |
| `E2E-A11Y-01` | 입력 폼, 입력 오류, 라이트·다크 미리보기, 앱 다크 테마 상태마다 axe 위반 0 | WEB-08, P-03 | `e2e/a11y/` |
| `E2E-A11Y-02` | 키보드만으로 입력 → 생성 → 파일 탭 이동 → 복사까지 완료 | WEB-08, DONE-05 | `e2e/a11y/` |
| `E2E-A11Y-03` | 탭으로 이동한 모든 상호작용 요소에 포커스 표시가 보임 | WEB-08 | `e2e/a11y/` |
| `E2E-A11Y-04` | 375px 폭 결과 화면 → 가로 스크롤 없음, 스크린샷 첨부 | WEB-08 | `e2e/a11y/` |

`E2E-A11Y-*` 작성 규칙은 [e2e-a11y.md](../../sensors/test-authoring/e2e-a11y.md).
