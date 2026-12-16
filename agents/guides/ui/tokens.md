# 토큰 사용 규칙

토큰 값을 만드는 규칙은 [tokens.md(도메인)](../domain/tokens.md)가 정본이다. 이 파일은 **앱 코드가 토큰을 어떻게 쓰는지**만 다룬다.

## 빠른 참조

| 층 | 예 | 앱 코드에서 |
|---|---|---|
| primitive | 팔레트 단계 `N-100`, `B-600` (11단계) | **직접 쓰지 않는다.** 생성기가 의미 토큰으로 연결한다 |
| semantic | `--background`, `--primary`, `--muted-foreground`, `--ring` | `bg-background`, `text-muted-foreground` 같은 유틸리티로 쓴다 |
| domain | `--price-up`, `--status-success` | `components/domain/` 안에서만 쓴다 |

- Tailwind 연결: `globals.css`의 `@theme inline { --color-primary: var(--primary); ... }`. 토큰을 추가하면 이 블록에도 같은 이름을 추가해야 유틸리티가 생긴다.
- 라이트 값은 `:root`, 다크 값은 `.dark`에 둔다. 값 자체는 생성기 출력과 같은 형식(OKLCH)을 쓴다.

## T-01. 이름은 `{용도}` 또는 `{용도}-foreground`

배경 계열 토큰은 짝이 되는 글자 토큰을 `-foreground`로 붙인다. 상태 이름은 `success|warning|danger|info|neutral` 5종, 가격은 `price-up|down|flat`만 쓴다. 새 이름을 만들지 않는다.

```tsx
// ✅ 짝을 맞춘다
<div className='bg-card text-card-foreground' />
// ❌ 짝이 어긋남: 대비 검사 쌍(CON-02)에 없는 조합
<div className='bg-card text-primary-foreground' />
// ❌ 없는 이름 (DS003)
<div className='bg-brand text-primary-500' />
```
검사: DS003(`design-rules.json`의 `tokens` 목록), 짝 맞춤은 리뷰.

## T-02. 토큰 추가는 생성기 스펙을 먼저 바꾼다

앱에서만 쓰는 임시 토큰을 `globals.css`에 직접 넣지 않는다. 필요하면 [도메인 tokens.md](../domain/tokens.md)에 `SEM-xx`로 먼저 추가하고, 생성 결과를 앱에 반영한다.

검사: 리뷰 (`globals.css` 변경은 스펙 변경과 같은 커밋에 있어야 한다).

## T-03. 색은 의미 토큰 유틸리티로만 쓴다

```tsx
// ✅
<p className='text-muted-foreground'>출금 한도는 매일 0시에 초기화됩니다.</p>
<Button variant='destructive'>출금 취소</Button>
// ❌ Tailwind 기본 팔레트 (DS001)
<p className='text-gray-500'>출금 한도는 매일 0시에 초기화됩니다.</p>
// ❌ 투명도 접미사도 같은 규칙 (DS001)
<div className='bg-red-500/10' />
```
검사: DS001. 허용 예외는 `bg-transparent`, `bg-current`, `text-inherit`(checker 규칙 참고). `bg-white`/`bg-black`은 checker가 통과시키지만 쓰지 않는다. 다크 모드에서 뒤집히지 않기 때문이다.

## T-04. 임의 색 값 금지

```tsx
// ✅
<div className='border border-border bg-card' />
// ❌ (DS002)
<div className='bg-[#2563eb] border-[oklch(0.9_0_0)]' />
```
검사: DS002.

## T-05. 인라인 style에 색을 넣지 않는다

```tsx
// ✅ 색은 클래스로
<span className='text-price-up'>+1,200원</span>
// ❌ (DS005)
<span style={{ color: '#d92d20' }}>+1,200원</span>
// ❌ 우회 시도: 변수를 style의 색 속성에 넣는 것도 안 된다
<span style={{ color: 'var(--price-up)' }} />
```
`fill`, `stroke`, `background`, `backgroundColor`, `borderColor`도 같다. 아이콘 색은 `className='text-muted-foreground'`로 준다(`lucide-react`는 `currentColor`를 쓴다).

검사: DS005.

## T-06. 색이 아닌 임의 값은 줄인다 (경고)

간격·크기·둥글기는 Tailwind 스케일을 쓴다. 스케일에 없는 값이 정말 필요하면(예: 코드 뷰어 `max-h-[28rem]`) 이유를 주석으로 남긴다.

```tsx
// ✅
<Card className='p-4 rounded-lg' />
// ❌ (DS004 warn)
<Card className='p-[13px] rounded-[7px]' />
```
`rounded-*`는 `--radius`에서 파생된 `rounded-sm|md|lg|xl`만 쓴다. 검사: DS004(경고, 새 경고를 늘리지 않는다), 근거 주석은 리뷰.

## T-07. 미리보기 래퍼 예외 (WEB-03)

생성된 토큰을 화면에 보여주려면 사용자 팔레트를 CSS 변수로 주입해야 한다. **이 한 곳만** 예외다.

허용 조건을 모두 만족해야 한다.
1. 위치: 미리보기 래퍼 컴포넌트 **하나**(`apps/web/src/features/preview/components/PreviewSurface.tsx`. 라이트용, 다크용은 같은 컴포넌트에 `dark` 클래스 여부만 다르다).
2. `style` 객체의 **키가 전부 `--`로 시작하는 CSS 변수**다. `color`, `backgroundColor` 같은 색 속성은 쓰지 않는다.
3. 값은 API 응답(또는 `@dsg/core`)의 토큰에서 만든 문자열이다. 직접 쓴 색 리터럴을 넣지 않는다.
4. 래퍼 **안쪽** 요소는 일반 규칙(T-03~T-05)을 그대로 따른다. 래퍼 안에서도 `bg-[#...]`는 안 된다.
5. 변수는 래퍼 요소에만 걸어 앱 나머지로 새지 않게 한다. 앱 전체 `:root`를 바꾸지 않는다.

```tsx
// ✅ 변수만 주입, 색 속성 없음
<div className={cn('bg-background text-foreground rounded-lg border border-border p-4', dark && 'dark')}
     style={cssVars}>   {/* cssVars: Record<`--${string}`, string> */}
  <Button>생성하기</Button>
</div>
// ❌ 래퍼에 색 속성을 직접 지정 (DS005)
<div style={{ ...cssVars, backgroundColor: cssVars['--background'] }} />
```
`cssVars`는 키가 `--`로 시작하는 문자열만 허용하는 타입(템플릿 리터럴 타입)으로 좁혀, 변수가 아닌 키가 들어오면 타입 오류가 나게 한다.

검사: DS005(CSS 변수 주입은 통과), 타입 검사(키 형식), E2E-PRV-01(변수가 미리보기 밖으로 새지 않음), 래퍼가 하나뿐인지는 리뷰.

**색 견본(팔레트 WEB-04, 입력 요약의 브랜드 색 WEB-02)도 같은 조건으로 허용한다** (T8). 팔레트 단계(`brand-500` 등)와 입력 브랜드 색은 토큰이 아니라서 토큰 유틸리티로 칠할 수 없다.
- 위치: `apps/web/src/components/color-swatch.tsx`의 `ColorSwatch` 하나. 팔레트(`PaletteSection`)와 입력 요약(`InputSummary`)이 이 컴포넌트를 쓴다. 다른 곳에서 `style`로 색을 넣지 않는다.
- `style`에는 변수 하나(`{ '--swatch': <core가 만든 oklch 글자 또는 INPUT-01로 정규화된 hex> }`)만 넣고, 색은 그 변수를 읽는 클래스(`bg-(--swatch)`)로 칠한다. 이 클래스는 색 리터럴이 없는 임의 값이라 DS004 경고 1건이 남는다.
- 칩은 장식(`aria-hidden`)이고, 단계 이름·oklch·hex(입력 요약은 hex)는 글자로 따로 보인다(E2E-PRV-04, E2E-GEN-15).

## T-08. 다크 모드

- 앱 테마는 `prefers-color-scheme`을 따른다(`WEB-08`). `globals.css`의 `@media (prefers-color-scheme: dark) { :root { … } }`가 `:root` 값만 다크 값으로 바꾼다. `html`에 `dark` 클래스를 붙이지 않는다.
  - 이유: `dark` 클래스는 다크 미리보기 래퍼(T-07) 전용이다. `html`에 붙이면 라이트 미리보기도 `.dark`의 자손이 되어 shadcn 컴포넌트의 `dark:` 변형이 라이트 미리보기에 걸린다(`WEB-03` "앱 전체 테마와 무관"). 미디어 쿼리 블록 값이 `.dark` 블록과 같은지는 `apps/web/src/app/globals.test.ts`가 본다.
- 컴포넌트 안에서 `dark:` 색 분기를 쓰지 않는다(shadcn 원본 `components/ui`의 `dark:` 변형은 다크 미리보기 래퍼 안에서만 적용된다).
- 토큰이 이미 라이트/다크 값을 모두 가지므로 `bg-card` 한 줄이면 두 모드가 해결된다. `dark:bg-gray-900` 같은 분기는 DS001이다.
- 새 화면은 라이트와 다크 둘 다 눈으로 확인하고, a11y E2E의 "앱 테마 다크" 상태가 통과해야 한다.

```tsx
// ✅
<Card className='bg-card text-card-foreground' />
// ❌ (DS001) 모드별 팔레트 분기
<Card className='bg-white dark:bg-gray-900' />
```
검사: DS001, E2E-A11Y-01 (다크 상태 axe).

## T-09. 토큰 이름을 타입으로 쓸 때

토큰 이름이 prop으로 필요하면(예: 대비 리포트의 글자/배경 이름 표시) `@dsg/core`의 `TTokenName`을 import한다. 문자열 리터럴을 앱에서 다시 나열하지 않는다.

검사: 타입 검사, 중복 나열은 리뷰.
