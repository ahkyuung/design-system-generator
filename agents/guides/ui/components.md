# 컴포넌트 규칙

shadcn/ui 위에 앱 컴포넌트를 쌓는 방법. 색 규칙은 [tokens.md](tokens.md), 접근성은 [accessibility.md](accessibility.md).

## 빠른 참조

| 항목 | 규칙 |
|---|---|
| 위치 | `components/ui/` shadcn(CLI), `components/domain/` 도메인, `features/<기능>/` 화면 단위 |
| 변형 | `cva`, 키는 `variant`·`size`, 크기 `sm\|md\|lg` |
| className | 항상 받고 `cn(base, variants, className)`으로 **마지막**에 합친다 |
| props 타입 | `React.ComponentProps<'button'>` + `VariantProps<typeof xVariants>` |
| 아이콘 | `lucide-react`, 장식이면 `aria-hidden` |
| 파일 | 컴포넌트 하나 = 파일 하나, 이름은 kebab-case 파일 + PascalCase export |

## C-01. 변형 값은 `as const` 배열에서 타입을 만든다

```ts
// ✅ 배열이 단일 출처. 화면의 선택지·테스트 순회에도 같은 배열을 쓴다
export const SEVERITY = ['info', 'warning', 'danger'] as const
export type TSeverity = (typeof SEVERITY)[number]
// ❌ 같은 값을 타입과 배열에 따로 적음
type TSeverity = 'info' | 'warning' | 'danger'
const severities = ['info', 'warning']   // 어긋남
```
`cva`의 `variants` 키는 이 배열과 같아야 한다. `Record<TSeverity, string>`으로 정의하면 하나 빠질 때 타입 오류가 난다.

검사: 타입 검사(`Record` 누락), 리뷰(배열 중복 정의).

## C-02. `className`을 받고 `cn()` 마지막에 합친다

사용자가 넘긴 클래스가 기본 클래스를 이길 수 있어야 한다. `tailwind-merge`는 뒤에 오는 것을 남긴다.

```tsx
// ✅
function ReportRow({ className, ...props }: React.ComponentProps<'tr'>) {
  return <tr className={cn('border-b border-border', className)} {...props} />
}
// ❌ className을 버림
function ReportRow(props: React.ComponentProps<'tr'>) {
  return <tr className='border-b border-border' {...props} />
}
// ❌ 순서가 반대라 호출부 클래스가 무시됨
<tr className={cn(className, 'border-b border-border')} />
// ❌ 문자열 이어붙이기 (충돌한 유틸리티가 둘 다 남음)
<tr className={`border-b ${className}`} />
```
나머지 props(`...props`)는 루트 요소로 전달한다. `ref`는 React 19의 prop으로 받는다(`forwardRef` 불필요).

검사: 리뷰. 컴포넌트 단위 테스트에서 `className` 전달 시 루트에 반영되는지 1건 확인한다(`yarn test`).

## C-03. 변형은 `cva`, 키는 `variant`와 `size`

```tsx
// ✅
const noticeVariants = cva('flex items-start gap-2 rounded-md border p-3 text-sm', {
  variants: {
    variant: {
      default: 'border-border bg-card text-card-foreground',
      destructive: 'border-destructive text-destructive',
    },
    size: { sm: 'p-2 text-xs', md: 'p-3 text-sm', lg: 'p-4 text-base' },
  },
  defaultVariants: { variant: 'default', size: 'md' },
})
// ❌ 삼항으로 클래스를 고름 (분기가 늘면 읽을 수 없고 타입이 없음)
<div className={isError ? 'border-destructive' : 'border-border'} />
// ❌ prop 이름이 제각각
<Notice kind='error' scale='big' />
```
- 의미(색) 변형은 `variant`, 크기는 `size`. `intent`, `kind`, `type`, `color`를 쓰지 않는다.
- 상태 5종(`success|warning|danger|info|neutral`)은 `variant`가 아니라 도메인 컴포넌트의 `status`다([domain-components.md](domain-components.md)).
- `defaultVariants`를 반드시 둔다. 필수 prop으로 강제하지 않는다.

검사: 리뷰, 타입 검사.

## C-04. 크기는 `sm|md|lg`, 픽셀 숫자 금지

```tsx
// ✅
<Button size='sm'>복사</Button>
// ❌ 픽셀 숫자 prop
<Button size={28}>복사</Button>
```
`sm|md|lg` 외 크기(`icon`, `xs`)는 shadcn 기본 컴포넌트가 이미 가진 것만 쓴다. 새로 만들지 않는다. 크기별 부속값(아이콘 크기 등)은 `cva` 안 클래스(`size-4`)로 두고 숫자 맵을 따로 만들지 않는다.

검사: 타입 검사, 리뷰.

## C-05. 조건부 클래스는 `cn()` 안에서

```tsx
// ✅
<li className={cn('rounded-md px-3 py-2', selected && 'bg-accent text-accent-foreground')} />
// ❌ 템플릿 문자열 (checker가 고정 부분만 읽고, 병합도 안 됨)
<li className={`rounded-md px-3 py-2 ${selected ? 'bg-accent' : ''}`} />
```
상태는 가능하면 `data-[state=...]:` 또는 `aria-selected:` 변형으로 쓴다. 상태가 DOM에 남아 접근성 도구와 E2E가 읽을 수 있다.

검사: 리뷰. 클래스 문자열 자체는 DS001~DS007이 `cn(...)` 안까지 읽는다.

## C-06. shadcn 컴포넌트는 CLI로 추가하고 최소로 고친다

1. `npx shadcn@latest add <name>`으로 넣는다. 손으로 복사하지 않는다. 의존성이 새로 생기면 `yarn npm audit`와 의존성 승인 절차를 먼저 거친다([checks.md](../../sensors/checks.md) ⑥).
2. `components/ui/*`는 되도록 고치지 않는다. 고쳤다면 파일 맨 위에 주석으로 남긴다. 고치지 않은 파일에는 주석을 달지 않는다.

```tsx
/**
 * shadcn button (CLI로 추가).
 * 수정: size에 'icon' 제거 (사용하지 않음). 그 외 원본과 동일.
 */
```
3. 앱 전용 변형·동작은 `ui/`를 고치지 말고 감싸는 컴포넌트를 `features/` 또는 `components/`에 만든다.
4. CLI가 넣은 클래스에 DS001/DS002 위반이 있으면(예: `bg-black/50` 오버레이) 토큰으로 바꾸고 수정 기록에 적는다. 임의로 `design-rules.json` 예외를 추가하지 않는다.
5. 다시 `add`로 덮어쓸 때는 수정 기록을 보고 같은 수정을 다시 적용한다.

검사: DS001/DS002(`--cwd apps/web`은 `ui/`도 검사), 수정 기록은 리뷰.

## C-07. 합성은 children과 슬롯으로, 변형 폭발은 막는다

```tsx
// ✅ children으로 합친다
<Card>
  <CardHeader><CardTitle>대비 리포트</CardTitle></CardHeader>
  <CardContent><ContrastTable rows={rows} /></CardContent>
</Card>
// ❌ prop이 늘어난다
<Card title='대비 리포트' showFooter footerText='...' headerIcon='alert' compact />
```
- boolean prop이 3개를 넘으면 컴포넌트를 나눈다.
- 동시에 쓰면 안 되는 prop은 판별 유니온으로 막는다(`icon-only`이면 `aria-label` 필수, [accessibility.md](accessibility.md) A-03).
- 서버 컴포넌트가 기본이다. 상태·이벤트가 필요한 파일에만 `'use client'`를 붙이고, 가능한 한 잎(leaf) 쪽에 둔다.

검사: 리뷰, 타입 검사(판별 유니온).

## C-08. 타입 이름과 JSDoc

- 타입은 `T` 접두사(`TSeverity`), 인터페이스는 `I` 접두사(`INoticeProps`), 상수는 `UPPER_SNAKE`.
- props에 설명 JSDoc을 달지 않는다. 이름과 타입으로 드러나지 않는 계약(받는 값의 단위·모양, 예: "절댓값을 받는다")만 한 줄로 적는다([comments.md](../code/comments.md) CMT-02, CMT-10).

검사: 리뷰.

## 체크리스트 (새 컴포넌트)

- [ ] `className`을 받고 `cn()` 마지막에 합친다
- [ ] 변형은 `cva` + `variant`/`size`, 크기는 `sm|md|lg`
- [ ] 변형 값 배열이 `as const` 한 곳에 있다
- [ ] 색은 토큰만, 포커스 표시가 있다
- [ ] 접근성 체크리스트 통과 ([accessibility.md](accessibility.md))
- [ ] `DS001~DS007` error 0, 새 warn 없음
- [ ] shadcn 수정이 있으면 파일 맨 위 주석에 기록
