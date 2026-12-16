# E2E: generator (`e2e/generator/`)

입력 폼, 검증 메시지, 생성 요청, 공유 URL. 시나리오 목록은 [web.md](../../guides/domain/web.md)와 [input.md](../../guides/domain/input.md)의 "E2E 시나리오" 절(`E2E-GEN-*`).

## 데이터 준비
- 이 폴더는 **화면에서 생성하는 흐름 자체**가 검증 대상이므로, 생성은 화면으로 한다. `createDesignSystem` 픽스처는 공유 URL 재방문 테스트의 준비 단계에서만 쓴다. 이전 생성기 주 버전 행은 `insertDesignSystemRow`로 넣는다([e2e-data.md](e2e-data.md) §2).
- 이름 필드에는 픽스처가 주는 고유 이름(`uniqueName()`)을 입력한다.

## 셀렉터
| 대상 | 셀렉터 |
|---|---|
| 브랜드 색 hex 입력 | `getByLabel('브랜드 색')` (텍스트 입력. 색 선택기는 `getByLabel('브랜드 색 선택기')`) |
| 이름 | `getByLabel('이름')` |
| 도메인 | `getByRole('radio', { name: '금융' })` |
| 가격 관례 | `getByRole('radiogroup', { name: '가격 관례' })` |
| 둥글기 | `getByRole('radio', { name: '보통' })` |
| 생성 버튼 | `getByRole('button', { name: '생성하기' })` |
| 생성 완료 알림 | `getByRole('status')` (aria-live 영역). 문구는 "생성 완료: 대비 검사 " + 리포트 요약(`e2e/_support/report.ts`의 `toReportSummary`) |
| 입력 요약 | `getByRole('region', { name: '입력 요약' })`, 항목은 그 안의 `getByRole('term')`·`getByRole('definition')`. 기대 문구는 `e2e/_support/labels.ts` |
| 결과 보기 링크(좁은 화면) | `getByRole('link', { name: '결과 보기' })` |
| 이전 버전 안내 | `getByRole('heading', { name: '이전 버전의 생성기로 만든 결과', level: 2 })` |

화면 문구를 바꾸면 이 표도 같은 커밋에서 고친다.

## 필수 단언
- **생성 성공**: URL이 `/design-systems/<16자 16진수>`로 바뀜(`toHaveURL(/\/design-systems\/[0-9a-f]{16}$/)`), 상태 영역에 "생성 완료" 문구, 미리보기 영역이 보임.
- **ID 일치**: URL의 ID와 `POST /api/design-systems` 응답의 `id`가 같다(`waitForResponse`로 응답을 함께 잡는다).
- **검증 오류**: 오류 문구가 입력 요소의 `aria-describedby`로 연결돼 있다(`toHaveAccessibleDescription`). 문구는 `input.md`의 오류 메시지 표와 일치.
- **요청 중 상태**: 버튼이 비활성화되고 "생성 중…"이 보인다. 응답을 지연시키려면 `page.route`로 해당 요청만 잡아 `route.continue()` 전에 기다린다(실제 시간 대기 금지, 프로미스로 제어).
- **공유 URL 재방문**: 새 페이지(`context.newPage()`)로 같은 URL을 열었을 때 리포트 요약 문구와 파일 탭 목록이 첫 화면과 같다.
- **요청 본문**: 화면에서 고른 값이 그대로 나가는지는 `page.waitForRequest`로 잡은 `postDataJSON()`을 기대 입력과 `toEqual`로 비교한다(부분 비교 금지).
- **다시 알림**: 같은 문구의 재알림은 글자가 같아 `toHaveText`로 구분되지 않는다. 첫 알림의 글자 노드 핸들을 잡아 두고 다음 행동 뒤 그 노드가 문서에서 빠졌는지(`isConnected === false`) 본다.

## 함정
- 색 선택기(`<input type="color">`)는 브라우저마다 조작 방식이 달라 불안정하다. 값 입력은 hex 텍스트 입력으로 하고, 색 선택기는 "두 입력이 동기화된다"는 단언에만 쓴다(`toHaveValue`).
- 가격 관례 라디오는 도메인이 일반이면 **DOM에 없다**(숨김이 아님). `toBeHidden`이 아니라 `toHaveCount(0)`으로 단언한다.
- 붙여 넣기 정규화(공백 제거, `#` 추가)는 `locator.fill`이 아니라 클립보드 붙여 넣기로 재현해야 진짜 흐름이다. 이 테스트만 클립보드 권한을 준다.
