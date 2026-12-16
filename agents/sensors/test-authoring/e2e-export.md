# E2E: export (`e2e/export/`)

결과물 파일 탭, 코드 복사, 설치 명령 복사, 직접 복사 설치 안내. 시나리오 목록은 [outputs.md](../../guides/domain/outputs.md)·[web.md](../../guides/domain/web.md)의 "E2E 시나리오" 절(`E2E-EXP-*`).

## 데이터 준비
- `createDesignSystem` 픽스처, `e2e/_support/inputs.ts`의 `FINANCE_KR_INPUT`(`#2563eb` 금융 한국)과 `GENERAL_INPUT`(`#2563eb` 일반, 컴포넌트 두 파일과 `class-variance-authority` 안내가 없는 경우). 테스트 안에서 입력을 즉석으로 만들지 않는다.
- 이 폴더의 모든 스펙은 클립보드 권한을 준다(`test.use({ permissions: ['clipboard-read', 'clipboard-write'] })`, `e2e-data.md` §5).

## 셀렉터
| 대상 | 셀렉터 |
|---|---|
| 파일 탭 목록 | `getByRole('tablist', { name: '결과물 파일' })` |
| 파일 탭 | `getByRole('tab', { name: '<파일 경로>' })` (예: `src/styles/theme.css`) |
| 코드 영역 | `getByRole('tabpanel')` 안 `getByRole('code')` 또는 `<pre>` (역할 지정 필요 시 `getByTestId('file-content')`) |
| 복사 버튼 | `getByRole('button', { name: '<파일 경로> 복사' })` |
| 설치 명령 | `getByRole('button', { name: /^.+ 설치 명령 복사$/ })` |
| 직접 복사 설치 안내 | `getByRole('region', { name: '직접 복사해 설치할 때' })` |
| 전역 CSS 연결 줄 예 | 안내 영역 안 `getByTestId('theme-import-example')` (코드 블록이라 역할이 없다) |

## 필수 단언
- **탭 목록**: 탭 이름 목록 = API 응답 `files[].path` (순서 포함). 일반 도메인이면 컴포넌트 두 파일이 없다.
- **복사 내용**: 복사 버튼을 누른 뒤 클립보드 내용 = API 응답의 해당 파일 `content`와 **바이트 단위로 같다**(줄바꿈 포함). 화면에 보이는 코드 글자를 기대값으로 쓰지 않는다.
- **복사 알림**: 상태 영역에 "복사됨"이 보인다. 같은 항목을 다시 복사하면 첫 알림의 글자 노드가 문서에서 빠진다(다시 알림, `E2E-EXP-06`).
- **복사 실패**: `page.addInitScript`로 `navigator.clipboard.writeText`가 거절되게 만든 뒤 "복사하지 못했습니다: <이름>. <직접 복사 안내>" 문구가 보인다(`E2E-EXP-05`). 문구는 web.md `WEB-06`과 `features/export/export.util.ts`.
- **직접 복사 안내**: 연결 줄 예의 글자가 `@import "tailwindcss";` 줄바꿈 `@import "../styles/theme.css";`와 같다(OUT-02 사용 안내가 기대값). 금융이면 `class-variance-authority` 안내가 있고 일반이면 없다.
- **설치 명령**: 클립보드 내용이 `npx shadcn@latest add <NEXT_PUBLIC_SITE_URL>/registry/<id>/<항목>.json` 형식이고, 항목은 `api.md` `API-05`의 목록 중 하나다.

## 함정
- 코드 영역에 구문 강조를 넣으면 화면 글자에 공백·줄바꿈이 섞일 수 있다. 그래서 기대값은 항상 API 응답이다.
- 긴 파일(`check-design-rules.mjs`)은 화면에서 접혀 보일 수 있다. 복사는 전체 내용이어야 한다.
