# 도메인 컴포넌트 (StatusBadge, PriceText)

동작 정의의 정본은 [outputs.md](../domain/outputs.md) `OUT-06`이다. 토큰 값은 [tokens.md(도메인)](../domain/tokens.md) `SEM-02`. 여기서는 **앱 코드에서 어떻게 쓰고 어떻게 동기화하는지**를 다룬다. 두 컴포넌트는 금융 도메인(`domain: 'finance'`)에서만 존재한다.

## 빠른 참조

| 컴포넌트 | props | 클래스 |
|---|---|---|
| `StatusBadge` | `status`: `success\|warning\|danger\|info\|neutral` (기본 `neutral`), `children` **필수**, `className` | `bg-status-<status> text-status-<status>-foreground` (cva) |
| `PriceText` | `value: number`, `format?`, `showSign?`(기본 `true`), `className` | 양수 `text-price-up`, 음수 `text-price-down`, 0 `text-price-flat`, `tabular-nums` |

위치: `apps/web/src/components/domain/status-badge.tsx`, `price-text.tsx`.

## D-01. 도메인 토큰은 이 두 파일 안에서만 쓴다

`price-*`, `status-*` 토큰 유틸리티를 다른 곳에서 직접 쓰지 않는다. 화면은 컴포넌트를 쓴다.

```tsx
// ✅
<StatusBadge status='success'>출금 가능</StatusBadge>
<PriceText value={-1200} format={formatWon} />
// ❌ (DS006 warn) 도메인 밖에서 토큰 직접 사용
<span className='bg-status-success text-status-success-foreground'>출금 가능</span>
<span className='text-price-down'>-1,200원</span>
```
검사: DS006(경고지만 앱에서는 0으로 유지한다).

## D-02. 가격 증감에는 `price-*`, 상태에는 `status-*`

가격 증감 색에 `status-success`/`status-danger`를 쓰지 않는다. 한국식 관례에서 상승은 빨강이고, 상태의 "성공=초록"과 의미가 충돌한다(`SEM-02`).

```tsx
// ✅ 증감은 PriceText, 처리 상태는 StatusBadge
<PriceText value={change} format={formatRate} />
<StatusBadge status='warning'>확인 필요</StatusBadge>
// ❌ 증감을 상태 배지로
<StatusBadge status={change > 0 ? 'success' : 'danger'}>{change}</StatusBadge>
```
검사: 리뷰 (타입으로 막을 수 없음).

## D-03. `StatusBadge`는 항상 글자와 함께

`children`은 필수다. 5종 모두 같은 모양이므로 색만으로 구분되지 않는다. 글자는 상태의 의미를 말해야 한다("확인 필요"), "상태 1" 같은 코드 이름은 안 된다.

```tsx
// ✅
<StatusBadge status='danger'>한도 초과</StatusBadge>
// ❌ 타입 오류 (children 필수)
<StatusBadge status='danger' />
// ❌ 의미 없는 글자
<StatusBadge status='danger'>3</StatusBadge>
```
`status` 값을 서버 응답에서 받으면 유니온으로 좁히는 함수를 거친다. 알 수 없는 값은 `neutral`로 둔다.

검사: 타입 검사(children), E2E-PRV-02(배지 5종과 글자), 문구는 리뷰.

## D-04. `PriceText`는 부호를 글자로, 스크린리더 문구를 함께

- 양수 `+`, 음수 `−`(또는 `-`)는 항상 글자로 표시한다(`showSign` 기본 `true`). 색만으로 방향을 알리지 않기 위함이다.
- `상승`/`하락`/`변동 없음`을 `sr-only`로 붙인다. 숫자는 `tabular-nums`.
- `showSign={false}`는 부호가 표 머리글·주변 문구에 이미 있을 때만 쓴다. 그때도 `sr-only` 문구는 유지된다.
- 숫자 포맷은 호출부가 `format`으로 넘긴다. 컴포넌트 안에서 단위를 덧붙이지 않는다.

```tsx
// ✅ 포맷은 한 곳에서 정의해 재사용
const formatWon = (v: number) => `${v.toLocaleString('ko-KR')}원`
<PriceText value={1200} format={formatWon} />
// ❌ 부호를 끄고 색에만 의존
<PriceText value={1200} showSign={false} />   // 주변에 방향을 알리는 글자가 없으면 위반
// ❌ 반올림·약어로 꾸밈 (P-05: 수치를 꾸미지 않는다)
<PriceText value={1234567} format={(v) => `약 ${Math.round(v / 10000)}만원`} />
```
검사: E2E-PRV-02(부호 글자·스크린리더 설명), 단위 테스트(0이면 `text-price-flat`), 포맷은 리뷰.

## D-05. 앱 복사본은 생성 템플릿과 같아야 한다 (동기화 규칙)

생성기가 내보내는 `StatusBadge`/`PriceText`(core 템플릿 문자열)와 앱 안의 두 파일은 **같은 구현**이다(`WEB-03`). 어긋나면 미리보기가 거짓말을 한다.

1. 동작을 바꿀 때는 [outputs.md](../domain/outputs.md) `OUT-06`을 먼저 고친다.
2. `packages/core`의 템플릿과 `apps/web`의 파일을 **같은 커밋**에서 고친다. 한쪽만 고친 커밋은 반려한다.
3. 앱 파일에만 있는 것을 만들지 않는다: 추가 prop, 추가 클래스, 추가 의존성(`cn`, `cva` 외, `P-04`). 앱 전용 변형이 필요하면 감싸는 컴포넌트를 만든다.
4. 비교 단위는 **클래스 목록**과 props 시그니처다. 공백·import 경로 차이는 허용한다.
5. 비교 테스트가 실패하면 테스트를 고치지 말고 두 구현 중 틀린 쪽을 고친다.

검사: 단위 테스트(템플릿 문자열의 클래스 목록 == 앱 컴포넌트의 클래스 목록, `WEB-03`), 생성 결과물에 checker error 0(`OUT-06`), 리뷰.

## D-06. 미리보기에서는 같은 컴포넌트를 쓴다

미리보기(`WEB-03`)의 `StatusBadge`·`PriceText`는 앱 컴포넌트를 그대로 import한다. 미리보기 전용 복제본을 만들지 않는다. 토큰 값은 래퍼의 CSS 변수가 바꾼다([tokens.md](tokens.md) T-07).

검사: 리뷰, E2E-PRV-01~03.

## 체크리스트

- [ ] 화면 코드에 `price-*`/`status-*` 클래스가 직접 없다 (DS006 0건)
- [ ] 가격 증감은 `PriceText`, 처리 상태는 `StatusBadge`
- [ ] 배지에 의미 있는 글자, 가격에 부호 글자와 `sr-only` 문구
- [ ] 수치는 반올림·약어 없이 실제 값 (`P-05`)
- [ ] 동작을 바꿨다면 `OUT-06`, core 템플릿, 앱 파일을 한 커밋에서 고쳤다
