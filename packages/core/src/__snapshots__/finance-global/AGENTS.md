# acme-bank 디자인 규칙

이 프로젝트에서 화면 코드를 쓰는 에이전트는 아래 규칙을 따른다. 생성: design-system-generator 1.0.0. 직접 고치지 말고 다시 생성한다.

## 색은 토큰 유틸리티만 쓴다

색은 아래 토큰의 유틸리티(`bg-`, `text-`, `border-`, `ring-` 등 + 토큰 이름)로만 쓴다. 투명도는 `bg-primary/50`처럼 붙인다.

| 토큰 | 용도 | 예시 클래스 |
|---|---|---|
| `background` | 페이지 기본 배경 | `bg-background` |
| `foreground` | 기본 글자 | `text-foreground` |
| `card` | 카드 배경 | `bg-card` |
| `card-foreground` | 카드 위 글자 | `text-card-foreground` |
| `popover` | 팝오버·메뉴 배경 | `bg-popover` |
| `popover-foreground` | 팝오버·메뉴 위 글자 | `text-popover-foreground` |
| `primary` | 주요 버튼·강조 배경 (브랜드 색) | `bg-primary` |
| `primary-foreground` | `primary` 배경 위 글자 | `text-primary-foreground` |
| `secondary` | 보조 버튼 배경 | `bg-secondary` |
| `secondary-foreground` | `secondary` 배경 위 글자 | `text-secondary-foreground` |
| `muted` | 약한 배경 (구역 구분, 비활성) | `bg-muted` |
| `muted-foreground` | 보조 설명 글자 | `text-muted-foreground` |
| `accent` | 호버·선택된 항목 배경 | `bg-accent` |
| `accent-foreground` | `accent` 배경 위 글자 | `text-accent-foreground` |
| `destructive` | 삭제·오류 버튼 배경, 오류 글자 | `bg-destructive` |
| `destructive-foreground` | `destructive` 배경 위 글자 | `text-destructive-foreground` |
| `border` | 테두리·구분선 | `border-border` |
| `input` | 입력 필드 테두리 | `border-input` |
| `ring` | 포커스 표시 | `ring-ring` |
| `price-up` | 가격 상승 글자 (`<PriceText>` 안에서만) | `text-price-up` |
| `price-down` | 가격 하락 글자 (`<PriceText>` 안에서만) | `text-price-down` |
| `price-flat` | 가격 변동 없음 글자 (`<PriceText>` 안에서만) | `text-price-flat` |
| `status-success` | 성공 상태 배지 배경 (`<StatusBadge>` 안에서만) | `bg-status-success` |
| `status-success-foreground` | 성공 상태 배지 글자 (`<StatusBadge>` 안에서만) | `text-status-success-foreground` |
| `status-warning` | 주의 상태 배지 배경 (`<StatusBadge>` 안에서만) | `bg-status-warning` |
| `status-warning-foreground` | 주의 상태 배지 글자 (`<StatusBadge>` 안에서만) | `text-status-warning-foreground` |
| `status-danger` | 위험 상태 배지 배경 (`<StatusBadge>` 안에서만) | `bg-status-danger` |
| `status-danger-foreground` | 위험 상태 배지 글자 (`<StatusBadge>` 안에서만) | `text-status-danger-foreground` |
| `status-info` | 안내 상태 배지 배경 (`<StatusBadge>` 안에서만) | `bg-status-info` |
| `status-info-foreground` | 안내 상태 배지 글자 (`<StatusBadge>` 안에서만) | `text-status-info-foreground` |
| `status-neutral` | 중립 상태 배지 배경 (`<StatusBadge>` 안에서만) | `bg-status-neutral` |
| `status-neutral-foreground` | 중립 상태 배지 글자 (`<StatusBadge>` 안에서만) | `text-status-neutral-foreground` |

## 금지

- Tailwind 기본 팔레트 색: `bg-blue-500`, `text-gray-700`, `border-red-200` (DS001). `bg-white`, `bg-black` 대신 `bg-background`, `text-foreground`를 쓴다.
- 임의 색 값: `bg-[#fff]`, `text-[rgb(0,0,0)]`, `border-[oklch(0.5_0.1_250)]` (DS002)
- 토큰 목록에 없는 색 이름: `bg-brand`, `text-primary-500` (DS003)
- 인라인 style 색: `style={{ color: '#333' }}`, `backgroundColor`, `borderColor`, `fill`, `stroke` (DS005)
- 색만으로 의미를 전달하지 않는다. 상태·증감·오류는 글자나 아이콘을 함께 쓴다.
- 포커스 표시 제거: `outline-none`을 쓰면 `focus-visible:ring-2 focus-visible:ring-ring`을 함께 쓴다 (DS007)
- 간격·크기·둥글기의 임의 값: `p-[13px]`, `rounded-[7px]`. 스케일 값과 `rounded-sm`, `rounded-md`, `rounded-lg`, `rounded-xl`을 쓴다 (DS004)

## 테마 파일

- 토큰 정의는 `src/styles/theme.css`에 있고 전역 CSS가 이 파일을 불러온다. 이 파일과 전역 CSS의 `:root`, `.dark`, `@theme inline` 블록을 고치거나 색 변수를 더하지 않는다. 값을 바꾸려면 다시 생성한다.

## 다크 모드

- 다크 모드는 토큰이 처리한다. 루트 요소에 `dark` 클래스가 붙으면 모든 토큰이 다크 값으로 바뀐다.
- `dark:` 접두사로 색을 덮어쓰지 않는다. 잘못된 예: `bg-background dark:bg-gray-900`

## 금융 컴포넌트

- 가격 증감은 `<PriceText>`(`@/components/domain/price-text`)로 표시한다. 부호 글자와 스크린리더 문구가 함께 붙는다.
- 처리 상태는 `<StatusBadge>`(`@/components/domain/status-badge`)로 표시한다. 상태의 의미를 말하는 글자를 children으로 반드시 넣는다.
- `price-*`, `status-*` 유틸리티를 화면 코드에서 직접 쓰지 않는다. 두 컴포넌트 안에서만 쓴다 (DS006).
- 가격 증감에는 `status-*`가 아니라 `price-*`를 쓴다. 상승을 "성공", 하락을 "위험"으로 표시하지 않는다.
- 가격 관례 `global`: 상승은 초록, 하락은 빨강. 색은 토큰이 정하므로 컴포넌트 밖에서 바꾸지 않는다.

## 작업 후 검사

작업이 끝나면 `node scripts/check-design-rules.mjs`를 실행하고 error 0을 확인한다. error가 있으면 고친 뒤 다시 실행한다.
`src/components/ui/**`(shadcn 원본)는 검사에서 빠진다. 규칙 등급은 `design-rules.json`에 있다.
