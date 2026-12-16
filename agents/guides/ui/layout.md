# 레이아웃과 문구

화면 구성 자체는 [web.md](../domain/web.md)가 정본이다. 여기서는 반응형·간격·타이포·문구 규칙만 다룬다. 접근성 요건(375px 가로 스크롤 없음)은 [e2e-a11y.md](../../sensors/test-authoring/e2e-a11y.md)가 검증한다.

## 빠른 참조

| 항목 | 값 |
|---|---|
| 기준 | 모바일 우선. 기본 클래스 = 375px, `md:` `lg:`로 넓힌다 |
| 컨테이너 | `mx-auto w-full max-w-screen-xl px-4 md:px-6` |
| 간격 | Tailwind 스케일 (`gap-2/3/4/6/8`, `p-4`) |
| 글자 크기 | `text-xs/sm/base/lg/xl/2xl/3xl` 중에서만 |
| 높이 | 텍스트 영역은 `min-h-*` 또는 자동. 고정 `h-*` 금지 |

## L-01. 모바일 우선, 375px에서 가로 스크롤 없음

너비가 필요한 속성은 기본에 쓰지 않고 `md:` 이상에서 추가한다. 고정 너비(`w-[480px]`)와 `min-w-*` 큰 값을 피한다. 표·코드처럼 넓은 내용은 **그 요소만** `overflow-x-auto` 래퍼에 넣는다.

```tsx
// ✅ 입력과 미리보기는 좁으면 위아래, 넓으면 나란히 (WEB 화면 구성)
<div className='grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]'>
// ✅ 넓은 표는 자기 안에서만 스크롤
<div className='overflow-x-auto'><table className='w-full text-sm'>...</table></div>
// ❌ 고정 너비가 375px를 넘음
<div className='w-[480px]'>
// ❌ 그리드 자식이 줄어들지 못해 페이지가 가로로 늘어남 (minmax(0,..) 또는 min-w-0 필요)
<div className='grid grid-cols-[22rem_1fr]'>
```
`lg:grid-cols-[...]`의 `rem` 값은 색이 아닌 임의 값이라 DS004 경고 대상이다. 레이아웃 열 정의는 파일에 한 곳으로 모으고 이유를 주석으로 적어 경고를 늘리지 않는다(스케일 값 `lg:grid-cols-3`으로 풀리면 그쪽을 쓴다).

검사: E2E-A11Y-04(`scrollWidth <= innerWidth`), DS004, 리뷰.

## L-02. 컨테이너와 페이지 골격

- 페이지 루트는 `main` 하나. 그 안에 컨테이너 클래스(위 표)를 한 번만 둔다. 중첩 컨테이너를 만들지 않는다.
- 카드·섹션 안쪽 여백은 `p-4`(모바일), `md:p-6`. 섹션 사이 `space-y-6` 또는 `gap-6`.
- 가운데 정렬 본문은 읽기 폭을 `max-w-prose` 이하로 제한한다(설명 문단).

```tsx
// ✅
<main className='mx-auto w-full max-w-screen-xl space-y-6 px-4 py-6 md:px-6'>
// ❌ 페이지마다 다른 임의 너비
<main style={{ width: 1180 }}>
```
검사: 리뷰, DS005(`style` 색), DS004(임의 값).

## L-03. 간격은 스케일에서, 방향은 `gap`

형제 간격은 부모의 `gap-*` 또는 `space-y-*`로 준다. 자식마다 `mt-*`를 흩뿌리지 않는다. 음수 마진과 `!important`(`!p-0`)를 쓰지 않는다. 숫자는 4의 배수 스케일(`1, 2, 3, 4, 6, 8, 12`) 안에서 고른다.

```tsx
// ✅
<div className='flex flex-col gap-4'>
// ❌ 임의 값 (DS004), 자식마다 마진
<div><Field className='mt-[13px]' /><Field className='mt-[13px]' /></div>
```
검사: DS004, 리뷰.

## L-04. 텍스트 영역에 고정 높이를 주지 않는다

글자 크기를 키우거나 번역이 길어지면 잘린다. 높이는 내용이 정하게 하고, 최소만 `min-h-*`로 보장한다. 줄임이 필요하면 `truncate`/`line-clamp-*`와 함께 전체 값을 `title` 또는 펼침 UI로 제공한다.

```tsx
// ✅
<p className='min-h-6 text-sm'>{message}</p>
// ❌
<p className='h-6 overflow-hidden text-sm'>{message}</p>
```
고정 높이가 허용되는 것은 아이콘·아바타·입력창 등 글자가 한 줄로 고정된 컨트롤(shadcn 기본 `h-9`)뿐이다. 코드 뷰어는 `max-h-*` + `overflow-auto`.

검사: 리뷰. 375px 스크린샷(보고 첨부)에서 잘림이 없는지 눈으로 확인한다.

## L-05. 타이포 스케일

| 용도 | 클래스 |
|---|---|
| 페이지 제목 (`h1`) | `text-2xl font-semibold tracking-tight md:text-3xl` |
| 섹션 제목 (`h2`) | `text-xl font-semibold` |
| 카드 제목 (`h3`) | `text-lg font-medium` |
| 본문 | `text-base` (기본) |
| 보조·표 | `text-sm` |
| 캡션·견본 이름 | `text-xs text-muted-foreground` |
| 숫자 열(가격, 대비비) | `tabular-nums` |
| 코드, 토큰 이름, hex | `font-mono text-sm` |

- 글자 굵기는 `font-normal|medium|semibold`만. 제목 단계는 의미 요소(`h1`~`h3`)와 맞추고 크기만 보고 요소를 고르지 않는다.
- `text-[15px]` 같은 임의 크기를 쓰지 않는다. 글자 색은 `text-foreground`(기본), `text-muted-foreground`(보조).
- 본문 최소 `text-sm`. 그보다 작은 `text-xs`는 캡션에만.

검사: DS004(임의 크기), 리뷰.

## L-06. 문구는 한국어, 수치는 꾸미지 않는다

- UI 문구는 한국어, 해요체 또는 명사형으로 통일한다. 버튼은 동사형("생성하기", "복사"), 상태는 결과("생성 완료", "복사됨").
- 코드 식별자, 토큰 이름, 파일 경로, 명령은 원문 그대로(`text-muted-foreground`, `theme.css`).
- 숫자는 실제 값을 그대로 보인다(`P-05`). 대비비는 소수 둘째 자리(`4.52`), 개수는 정수. 반올림해서 기준을 넘겨 보이게 하거나 "약", "수십 개" 같은 표현을 쓰지 않는다. 요약 문구는 [web.md](../domain/web.md) `WEB-05` 형식 그대로("38개 중 35 통과, 2 보정, 1 경고, 0 실패").
- 천 단위 구분은 `toLocaleString('ko-KR')`, 금액 단위("원")는 호출부 `format`에서 붙인다.
- 오류 문구는 무엇이 잘못됐고 어떻게 고치는지 한 문장("`#`로 시작하는 6자리 hex를 입력해 주세요"). 느낌표, 이모지, 과장 표현을 쓰지 않는다.

```tsx
// ✅
<p>{`${total}개 중 ${pass} 통과, ${adjusted} 보정, ${warn} 경고, ${fail} 실패`}</p>
// ❌ 꾸밈
<p>대부분 통과했어요!</p>
```
검사: E2E-RPT-01(요약 숫자 == API 응답), 문구 톤은 리뷰.

## L-07. 반응형 확인 절차

1. 브라우저 개발자 도구에서 375px, 768px, 1280px로 본다.
2. 375px에서 가로 스크롤바가 없고, 텍스트가 잘리지 않고, 터치 대상이 겹치지 않는다.
3. 라이트·다크 둘 다 본다. 앱 테마는 시스템 설정을 따른다(`WEB-08`).
4. 보고에 375px 화면 스크린샷을 첨부한다(E2E가 자동 첨부하는 것을 쓴다).

검사: E2E-A11Y-04, 리뷰.

## 체크리스트

- [ ] 기본 클래스가 375px 기준이고 `md:`/`lg:`로 넓힌다
- [ ] 고정 너비·고정 높이(텍스트)·임의 간격이 없다
- [ ] 넓은 내용은 자기 래퍼에서만 가로 스크롤
- [ ] 글자 크기·굵기는 스케일 표 안에서
- [ ] 문구가 한국어이고 수치가 실제 값 그대로
