# E2E: a11y (`e2e/a11y/`)

접근성 자동 검사, 키보드 전용 흐름, 375px 반응형, 포커스 표시. 시나리오 목록은 [web.md](../../guides/domain/web.md)의 "E2E 시나리오" 절(`E2E-A11Y-*`).

## 공용 헬퍼
- `e2e/_support/a11y.ts`의 `expectNoA11yViolations(page, { include?, label })` 하나만 쓴다. 내부에서 `@axe-core/playwright`를 WCAG 2.1 A·AA 태그로 돌리고, 위반이 있으면 규칙 ID·대상 셀렉터·도움말 URL을 메시지에 담아 실패한다.
- 규칙 끄기(`disableRules`)는 헬퍼 인자로 받지 않는다. 꺼야 할 규칙이 생기면 헬퍼 안 목록에 태스크 ID와 이유를 함께 추가한다(전역 예외 한 곳).

## 필수 단언
- **화면 상태별 axe**: 아래 상태마다 위반 0.
  1. 첫 화면(입력 폼)
  2. 입력 오류가 보이는 상태
  3. 결과 화면 — 라이트 미리보기 영역 (`include: 라이트 미리보기 영역`)
  4. 결과 화면 — 다크 미리보기 영역
  5. 결과 화면 전체, 앱 테마 다크(`page.emulateMedia({ colorScheme: 'dark' })`)
- **키보드 전용 흐름**: 마우스 동작(`click`) 없이 `keyboard.press('Tab'|'Shift+Tab'|'Space'|'Enter'|'ArrowDown'|'ArrowRight'|'ControlOrMeta+A')`만으로 입력 → 생성 → 파일 탭 이동 → 복사까지 끝난다. 각 단계에서 포커스된 요소를 `toBeFocused()`로 확인한다. 이 스펙에서 `locator.click()`, `locator.fill()`은 금지(입력은 `keyboard.type`). `ArrowRight`는 파일 탭 목록(`tablist`) 안 이동, `ControlOrMeta+A`는 기본값이 든 입력 칸을 전체 선택한 뒤 `keyboard.type`으로 덮어쓸 때 쓴다.
- **포커스 표시**: 탭으로 이동한 각 상호작용 요소에서, 포커스 상태의 계산된 outline(스타일·두께·색·간격)이 `none`이 아니면서 포커스를 뺀 상태와 다르거나, `box-shadow`가 포커스를 뺀 상태와 다르다(`DS007`과 같은 의도). 평소에도 있는 outline·그림자는 포커스 표시로 치지 않는다(`e2e/_support/a11y.ts`의 `collectFocusIndicators`).
- **375px**: `mobile` 프로젝트에서 결과 화면의 `document.documentElement.scrollWidth <= window.innerWidth`. 화면 전체 스크린샷을 `testInfo.attach('375px', ...)`로 첨부한다(보고 첨부용, 비교 판정 아님).

## 함정
- axe는 화면에 **그려진** 것만 검사한다. 다크 미리보기처럼 접혀 있거나 탭 뒤에 숨은 영역은 먼저 펼친 뒤 검사한다.
- 생성 직후 애니메이션 중에 axe를 돌리면 대비 오탐이 날 수 있다. 상태 영역의 "생성 완료" 문구를 기다린 뒤 돌리고, 앱은 `prefers-reduced-motion`을 존중하므로 `mobile`·`desktop` 프로젝트 모두 `reducedMotion: 'reduce'`로 설정한다.
