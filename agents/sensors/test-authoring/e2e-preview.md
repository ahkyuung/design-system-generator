# E2E: preview (`e2e/preview/`)

라이트/다크 미리보기, 팔레트 견본, 도메인 컴포넌트. 시나리오 목록은 [web.md](../../guides/domain/web.md)·[palette.md](../../guides/domain/palette.md)·[tokens.md](../../guides/domain/tokens.md)의 "E2E 시나리오" 절(`E2E-PRV-*`).

## 데이터 준비
- 준비 단계이므로 `createDesignSystem(input)` 픽스처로 만들고 `/design-systems/<id>`로 바로 간다. 입력 폼을 거치지 않는다.
- 입력은 `e2e/_support/inputs.ts`의 상수만 쓰고 테스트 안에서 즉석으로 만들지 않는다. 지금 쓰는 것:

  | 상수 | 값 | 쓰는 곳 |
  |---|---|---|
  | `FINANCE_KR_INPUT` | `#2563eb` 금융 한국 | 기본 |
  | `GENERAL_INPUT` | `#2563eb` 일반 | 일반 도메인이면 출금 예시·도메인 컴포넌트가 없는지 |
  | `FINANCE_GLOBAL_SAME_COLOR_INPUT` | `#2563eb` 금융 글로벌 | 관례 반영(`E2E-PRV-03`). 브랜드 색을 한국과 같게 두어 가격 색 차이가 관례에서만 오게 한다 |
  | `ACHROMATIC_INPUT` | `#808080` | 무채색 처리(`E2E-PRV-05`, `PAL-05`) |

  새 입력이 필요하면 이유와 함께 상수를 추가하고 이 표를 고친다.

## 셀렉터
| 대상 | 셀렉터 |
|---|---|
| 라이트 미리보기 영역 | `getByRole('region', { name: '라이트 미리보기' })` |
| 다크 미리보기 영역 | `getByRole('region', { name: '다크 미리보기' })` |
| 팔레트 견본 | `getByTestId('palette-<팔레트>-<단계>')` (예: `palette-brand-500`) — 견본은 역할이 없는 장식 요소라 테스트 ID 허용 |
| 상태 배지 | 영역 안에서 `getByText('출금 가능')` 등 기획 문서의 예시 문구 |

## 필수 단언
- **변수 범위**: 미리보기 래퍼의 계산된 CSS 변수(`getComputedStyle(el).getPropertyValue('--primary')`)가 생성된 토큰 값과 같다. 조회 API 응답(`IDesignSystemResponse`)에는 토큰이 없으므로, 같은 토큰을 담은 테마 레지스트리 항목 `/registry/<id>/theme.json`의 `cssVars.light`(`formatOklch` 값, `radius` 포함)와 비교한다(`e2e/_support/api.ts`의 `fetchThemeCssVars`). 다크 영역은 `cssVars.dark`와 비교.
- **범위 누수 없음**: 미리보기 밖 요소(페이지 머리글, 문서 루트)의 테마 토큰 **전부**(테마 항목 `cssVars.light`·`dark`의 이름 합집합)가 결과가 없는 첫 화면(`/`)에서 읽은 같은 요소의 값과 같다(앱 자체 테마 유지). 기대값은 앱 자체 토큰이고, `--primary` 하나만 비교하지 않는다.
- **쇼케이스(`E2E-PRV-06`)**: 라이트·다크 영역 각각 안에서 버튼 4종(`getByRole('button', { name: '기본' | '보조' | '외곽선' | '위험', exact: true })`), 카드 제목 `알림 받을 주소`, 입력 `getByRole('textbox', { name: '이메일' })`, 표 `getByRole('table', { name: '설정 예시' })`(머리글 포함 3행), 금융이면 `출금 금액` 입력과 `출금하기` 버튼. 일반이면 출금 예시가 없다(`toHaveCount(0)`). 목록은 web.md `WEB-03` "보여줄 것".
- **팔레트 글자 표시**: 견본마다 단계 이름, `oklch(...)`, hex 글자가 보인다(색만 보여주지 않는다, `WEB-04`).
- **도메인 컴포넌트**: 금융이면 상태 배지 5종과 가격 표시 3종(양수·음수·0)이 보이고, 가격 표시에 부호 글자(+/−)와 `sr-only` 설명(`상승`/`하락`/`변동 없음`)이 있다. 일반이면 둘 다 없다(`toHaveCount(0)`).
- **관례 반영**: 한국 관례의 양수 가격 요소와 글로벌 관례의 양수 가격 요소의 계산된 `color`가 다르다. 기대 색은 각 결과의 테마 항목 `cssVars.light['price-up']`.

## 함정
- 계산된 색은 브라우저가 `oklch(...)` 또는 `rgb(...)`로 돌려줄 수 있다. 비교는 `e2e/_support/color.ts`의 `toComparableColor()`로 같은 형식(sRGB 0~255 정수)으로 바꾼 뒤 한다. 문자열을 그대로 비교하지 않는다.
- 다크 미리보기는 `dark` 클래스가 래퍼에 붙은 상태다. `page.emulateMedia({ colorScheme })`로 바꾸면 앱 테마가 바뀌는 것이지 미리보기 검증이 아니다. 섞지 않는다.
