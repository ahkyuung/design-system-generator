# 접근성 규칙

접근성은 기본값이다(`P-03`). 자동 검사의 절차와 필수 단언은 [e2e-a11y.md](../../sensors/test-authoring/e2e-a11y.md), 대비 기준과 검사 쌍은 [contrast.md](../domain/contrast.md)가 정본이다. 여기서는 **코드를 쓸 때 지킬 것**만 적는다.

## 빠른 참조

| 상황 | 쓸 것 |
|---|---|
| 동작을 일으킴 | `<button type='button'>` (이동이면 `<a>` / `next/link`) |
| 입력 | `<Label htmlFor>` + `<Input id>` |
| 오류 문구 | 필드 아래 글자 + `aria-describedby`, `aria-invalid` |
| 아이콘만 있는 버튼 | `aria-label` 필수 |
| 장식 아이콘 | `aria-hidden` |
| 상태 알림 | `aria-live='polite'` 영역 |
| 포커스 | `focus-visible:ring-2 focus-visible:ring-ring` |

## A-01. 의미 있는 요소를 먼저 쓴다

`div`에 `onClick`을 달지 않는다. 제목은 `h1`~`h3`를 순서대로, 목록은 `ul`/`ol`, 표는 `table`(+`th scope`), 영역은 `main`/`section`/`nav`를 쓴다. 한 화면에 `h1`은 하나.

```tsx
// ✅
<button type='button' onClick={copy}>복사</button>
<section aria-labelledby='report-title'><h2 id='report-title'>대비 리포트</h2>...</section>
// ❌ 키보드로 닿지 않고 역할이 없음
<div onClick={copy}>복사</div>
// ❌ 제목 단계 건너뜀
<h1>생성기</h1><h4>팔레트</h4>
```
`role`로 의미를 덧씌우기 전에 맞는 요소가 있는지 본다(`role='button'`보다 `<button>`).

검사: Biome `a11y`(비대화형 요소 핸들러, 잘못된 role), E2E-A11Y-01(axe), 제목 순서는 리뷰.

## A-02. 모든 입력에 라벨

보이는 `<Label>`을 `htmlFor`/`id`로 연결한다. `placeholder`는 라벨이 아니다. 오류는 글자로 보이고 입력과 연결한다(`WEB-01`).

```tsx
// ✅
<Label htmlFor='brand-hex'>브랜드 색</Label>
<Input id='brand-hex' value={hex} aria-invalid={!!error} aria-describedby={error ? 'brand-hex-error' : undefined} />
{error && <p id='brand-hex-error' className='text-sm text-destructive'>{error}</p>}
// ❌ 라벨 없음, 오류는 색만 바뀜
<Input placeholder='브랜드 색' className='border-destructive' />
```
라디오·체크박스는 `fieldset` + `legend`로 묶는다(도메인, 가격 관례, 둥글기).

검사: Biome `a11y`(라벨 연결), axe(`label` 규칙), E2E-A11Y-01(입력 오류 상태).

## A-03. 아이콘만 있는 버튼은 이름을 붙인다

```tsx
// ✅
<Button variant='ghost' size='sm' aria-label='파일 내용 복사'>
  <Copy aria-hidden='true' />
</Button>
// ❌ 이름 없음
<Button variant='ghost' size='sm'><Copy /></Button>
```
- `aria-label`은 동작을 말한다("복사"가 아니라 "theme.css 복사"처럼 대상이 여럿이면 대상까지).
- 아이콘 버튼 컴포넌트를 만들 때는 판별 유니온으로 `aria-label`을 필수로 만든다.
- 터치 대상은 `size='md'`(h-9) 이상을 기본으로 하고, 더 작은 `sm`은 밀집 표에서만 쓴다.

검사: axe(`button-name`), 타입 검사(필수 prop), E2E-A11Y-01.

## A-04. 포커스 표시를 지운다면 대체한다 (DS007)

shadcn 컴포넌트는 이미 `focus-visible:ring-*`을 가진다. 직접 만든 요소도 같은 모양을 쓴다.

```tsx
// ✅
<button className='rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring'>...</button>
// ❌ (DS007)
<button className='outline-none'>...</button>
// ❌ focus: 로는 마우스 클릭에도 링이 남고, 대체가 없으면 같은 위반
<button className='focus:outline-none'>...</button>
```
`tabIndex`는 0 또는 -1만 쓴다. 양수 금지. 포커스 순서는 DOM 순서를 따르게 하고 `order-*`로 시각 순서만 바꾸지 않는다.

검사: DS007, E2E-A11Y-03(탭으로 이동한 요소의 포커스 표시).

## A-05. 색만으로 의미를 전하지 않는다

상태·증감·결과는 글자(+필요하면 아이콘)와 함께 보낸다.

```tsx
// ✅ 대비 리포트의 결과 칸 (WEB-05)
<td><span className='inline-flex items-center gap-1'><Check aria-hidden='true' className='size-4' />통과</span></td>
// ❌ 점 색만
<td><span className='size-2 rounded-full bg-status-success' /></td>
```
`StatusBadge`는 children이 필수이고 `PriceText`는 부호와 스크린리더 문구를 가진다([domain-components.md](domain-components.md)). 링크는 색 외에 밑줄이나 굵기 같은 단서를 둔다.

검사: E2E-RPT-04, E2E-PRV-02(글자 존재), 타입 검사(children 필수), 나머지는 리뷰.

## A-06. 대비 목표

- 일반 글자 ≥ 4.5:1, 큰 글자·UI 경계(`ring`, `border`, `input`) ≥ 3:1. 기준표는 [contrast.md](../domain/contrast.md) `CON-02`.
- 토큰 쌍을 지키면 대비는 보장된다. **쌍에 없는 조합**(`text-muted-foreground`를 `bg-accent` 위에 올리기)은 보장 밖이다. 쌍 표에 있는 조합만 쓴다.
- `opacity-50`, `text-foreground/40`처럼 글자를 흐리게 하는 것은 대비를 깨므로 비활성 상태가 아니면 쓰지 않는다. 비활성 컨트롤은 대비 면제지만 `disabled`를 실제 속성으로 둔다.

검사: E2E-A11Y-01(axe `color-contrast`, 라이트·다크 모두), 쌍 준수는 리뷰.

## A-07. 키보드로 끝까지 간다

- 모든 상호작용은 Tab/Shift+Tab, Enter/Space, 방향키(라디오·탭)로 가능해야 한다.
- 탭 패널(파일 탭)은 shadcn `Tabs`(방향키 이동 내장)를 쓰고 직접 만들지 않는다.
- 모달·팝오버는 shadcn(Radix) 컴포넌트를 쓴다. 포커스 가둠과 Esc 닫기를 끄지 않는다.
- 생성 완료·복사됨 같은 결과는 `aria-live='polite'`로 알린다(`WEB-02`, `WEB-06`). 포커스를 뺏지 않는다.

```tsx
// ✅ 상태 영역은 항상 DOM에 있고 내용만 바뀐다
<p aria-live='polite' className='text-sm text-muted-foreground'>{status}</p>
// ❌ 조건부로 통째로 마운트하면 일부 스크린리더가 읽지 않음
{status && <p aria-live='polite'>{status}</p>}
```
검사: E2E-A11Y-02(키보드 전용 흐름), axe.

## A-08. 모션은 줄일 수 있어야 한다

애니메이션과 전환에는 `motion-safe:`를 붙이거나 `motion-reduce:`로 끈다. 로딩 스피너 같은 필수 표시는 회전 대신 글자("생성 중…")를 함께 둔다.

```tsx
// ✅
<Loader2 aria-hidden='true' className='size-4 motion-safe:animate-spin' />
// ❌ 사용자 설정 무시
<Loader2 className='size-4 animate-spin' />
```
E2E는 `reducedMotion: 'reduce'`로 돌아가므로, 모션이 있어야만 나타나는 정보를 만들지 않는다.

검사: 리뷰(grep `animate-`에 `motion-safe:` 접두 여부), E2E 설정.

## A-09. 이미지와 아이콘

- 의미 있는 이미지는 `alt`에 내용을, 장식은 `alt=''`. 아이콘은 `lucide-react`만 쓰고 장식이면 `aria-hidden='true'`.
- 글자 옆 아이콘은 장식이다. 글자 대신 아이콘만 쓰면 A-03을 따른다.

검사: Biome `a11y`(`alt`), axe.

## 체크리스트

- [ ] 요소가 의미에 맞다 (`button`, `a`, `h*`, `table`)
- [ ] 입력마다 라벨, 오류는 글자 + `aria-describedby`
- [ ] 아이콘 버튼에 `aria-label`, 장식 아이콘에 `aria-hidden`
- [ ] `outline-none`이면 `focus-visible:ring-*`
- [ ] 색 외 신호(글자)가 있다
- [ ] 토큰 쌍을 지켰다, 글자를 투명도로 흐리지 않았다
- [ ] 키보드만으로 새 흐름을 끝까지 갔다
- [ ] 애니메이션에 `motion-safe:`
- [ ] 라이트·다크 둘 다 확인, 375px 가로 스크롤 없음
