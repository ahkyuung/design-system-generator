# UI 가이드 (apps/web)

`apps/web`의 화면 코드를 쓸 때 따르는 규칙. 이 앱은 규칙을 생성하는 도구이므로, **우리 화면도 생성물에 들어가는 `design-rules.json`을 그대로 통과해야 한다**(`WEB-07`, 도그푸딩). 규칙의 근거 스펙은 [domain/](../domain/README.md), E2E 작성법은 [e2e-common.md](../../sensors/test-authoring/e2e-common.md)와 [e2e-a11y.md](../../sensors/test-authoring/e2e-a11y.md)가 정본이다. 여기서는 반복하지 않고 링크한다.

## 스택 전제

- Next.js App Router, Tailwind v4 (CSS 우선 설정, `@theme inline`), `.dark` 클래스로 라이트/다크 전환
- shadcn/ui 컴포넌트: `apps/web/src/components/ui/` (CLI로 추가)
- `cn()` = `clsx` + `tailwind-merge`, 변형은 `cva`, 아이콘은 `lucide-react`
- CSS-in-JS 없음. 스타일은 Tailwind 유틸리티와 전역 CSS 변수뿐이다.

## 파일 지도

| 파일 | 다루는 것 |
|---|---|
| [tokens.md](tokens.md) | 토큰 층, 이름 규칙, 색 사용, 다크 모드, 미리보기 예외 |
| [components.md](components.md) | `cva`·`cn`·`className`, 변형 타입, shadcn 사용, 합성, 파일 구조 |
| [accessibility.md](accessibility.md) | 의미 요소, 라벨, 포커스, 색 외 신호, 대비, 모션 |
| [domain-components.md](domain-components.md) | `StatusBadge`, `PriceText`, 템플릿 동기화 |
| [layout.md](layout.md) | 모바일 우선, 컨테이너, 간격, 타이포 스케일, 문구 |

## 상위 10개 체크리스트

커밋 전에 모두 예/해당 없음이어야 한다.

1. 색은 의미 토큰 유틸리티만 쓴다 (`bg-primary`). 팔레트 색, 임의 색, 인라인 색이 없다. (`tokens.md` T-03~T-05)
2. 미리보기 래퍼 밖에서는 `style`에 색도 CSS 변수도 넣지 않는다. (`tokens.md` T-07)
3. 도메인 토큰(`price-*`, `status-*`)은 `components/domain/` 안에서만 쓴다. (`domain-components.md` D-01)
4. 모든 컴포넌트가 `className`을 받고 `cn()`의 **마지막** 인자로 합친다. (`components.md` C-02)
5. 변형은 `cva`의 `variant`/`size` 키, 크기는 `sm|md|lg`. (`components.md` C-03, C-04)
6. `outline-none`이 있으면 같은 요소에 `focus-visible:ring-*`이 있다. (`accessibility.md` A-04)
7. 입력마다 보이는 라벨이 있고, 아이콘만 있는 버튼에는 `aria-label`이 있다. (`accessibility.md` A-02, A-03)
8. 색만으로 의미를 전하지 않는다. 상태에는 글자가 있다. (`accessibility.md` A-05)
9. 375px에서 가로 스크롤이 없고, 텍스트 영역에 고정 높이가 없다. (`layout.md` L-01, L-04)
10. 앱 복사본의 `StatusBadge`/`PriceText`가 생성 템플릿과 같다. (`domain-components.md` D-05)

## 규칙 강제 수단 매핑

| 수단 | 실행 | 잡는 것 |
|---|---|---|
| 자체 checker | `node packages/checker/src/check-design-rules.mjs --cwd apps/web` (error 0이어야 함, [checker.md](../domain/checker.md)) | DS001 팔레트 색, DS002 임의 색, DS003 없는 토큰, DS004 임의 값(warn), DS005 인라인 색, DS006 도메인 토큰 직접 사용(warn), DS007 포커스 제거 |
| Biome | `yarn lint` | 접근성 규칙(`a11y`): 이미지 대체 텍스트, 버튼 `type`, 라벨 연결, 잘못된 `role`/`aria-*`, 클릭 핸들러만 있는 비대화형 요소 등 |
| 타입 검사 | `yarn typecheck` | 변형 유니온, `Record<TToken, ...>` 누락, `StatusBadge` children 필수 |
| 단위 테스트 | `yarn test` | 앱 컴포넌트와 생성 템플릿의 클래스 목록 일치 (`WEB-03`) |
| E2E a11y | `yarn e2e` ([e2e-a11y.md](../../sensors/test-authoring/e2e-a11y.md)) | axe 위반 0, 키보드 전용 흐름, 포커스 표시, 375px 가로 스크롤 |
| 리뷰 | 리뷰어(`code-reviewer`, 사람) | 자동화가 못 잡는 것: 의미 요소 선택, 라벨 문구, 색 외 신호의 충분성, 문구 톤, shadcn 수정 기록 |

각 규칙의 "검사" 줄은 위 표의 어느 수단이 잡는지 적는다. "리뷰"만 적힌 규칙은 자동 검사가 없으므로 보고에 확인 결과를 한 줄 남긴다.

## 규칙 표기

- 규칙 ID는 파일 접두사 + 번호: `T-xx`(tokens), `C-xx`(components), `A-xx`(accessibility), `D-xx`(domain-components), `L-xx`(layout).
- ✅는 따를 코드, ❌는 위반 코드. 예시는 이 앱의 화면(출금, 대비 리포트, 미리보기)에서 가져온다.
- 규칙을 어겨야 하면 코드 위에 이유를 주석으로 남기고 보고에 적는다. 검사 도구를 끄거나 `design-rules.json`에서 앱만 예외로 두는 것은 사용자 승인 없이 하지 않는다.

## 스킬 문서 형식

새 컴포넌트 규칙을 에이전트용 문서로 쓸 때는 `빠른 참조` (props 표) → `사용 예` (✅ 코드) → `체크리스트` (예/아니오 항목) 순서로 쓴다. 이 폴더의 파일도 같은 순서를 따른다.

## 작업 순서 (새 화면)

1. [web.md](../domain/web.md)에서 해당 `WEB-xx`와 E2E 시나리오를 읽는다.
2. 필요한 shadcn 컴포넌트를 CLI로 추가한다 ([components.md](components.md) C-06).
3. 토큰 유틸리티로만 스타일링한다 ([tokens.md](tokens.md)).
4. 금융 표시는 도메인 컴포넌트를 쓴다 ([domain-components.md](domain-components.md)).
5. `yarn lint && yarn typecheck && yarn test`, 이어서 `node packages/checker/src/check-design-rules.mjs --cwd apps/web`를 돌린다. 실제 출력만 보고한다(`P-05`, [checks.md](../../sensors/checks.md)).
6. 라이트·다크, 375px를 눈으로 확인한다 ([layout.md](layout.md) L-07).
