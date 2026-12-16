# 훅 (HOOK)

커스텀 훅을 쓰는 방법. 서버 상태 훅(`useReadX`, `useCreateX`)과 스토어 훅의 세부는 [state.md](state.md), 폼 훅은 [forms.md](forms.md)에 있다. 이름 규칙은 [naming.md](naming.md) NAME-07.

## HOOK-01. 선언 모양

`export const useX = (...) => { ... return { ... } }`. 파일 하나에 훅 하나, 파일 이름 = 훅 이름([files.md](files.md) FILE-01).
매개변수가 두 개 이상이면 객체 하나로 받는다.

```ts
// ✅ lib/hooks/useCopyToClipboard.ts
export const useCopyToClipboard = () => {
  const [copiedText, setCopiedText] = useState<Nullable<string>>(null)
  const [error, setError] = useState<Nullable<Error>>(null)

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedText(text)
      setError(null)
    } catch (caught) {
      setError(caught instanceof Error ? caught : new Error('클립보드에 쓰지 못했습니다'))
    }
  }

  return { copy, copiedText, isCopied: copiedText !== null, error }
}

// ❌ function 선언, default export, 한 파일에 훅 여럿
export default function useCopy() { /* ... */ }
export function useCopyStatus() { /* ... */ }
```

검사: code-reviewer

## HOOK-02. 객체를 돌려준다

값이 하나여도 객체로 돌려준다. 튜플은 쓰지 않는다. 소비하는 쪽은 필요한 것만 이름으로 꺼낸다.

```ts
// ✅
const { selectedMode } = usePreviewMode()
// ❌
const [selectedMode] = usePreviewMode()
```

React Query 훅은 `useQuery`·`useMutation`의 결과 객체를 그대로 돌려준다([state.md](state.md) STATE-03).

검사: code-reviewer

## HOOK-03. 훅은 화면 부수효과를 일으키지 않는다

훅은 상태와 함수를 돌려주고, 무엇을 보여줄지·어디로 갈지는 컴포넌트가 정한다. 훅 안에서 알림(toast), `alert`, 라우터 이동, 포커스 이동을 하지 않는다.

```tsx
// ✅ 컴포넌트가 결과를 보고 결정한다
const { copy, isCopied } = useCopyToClipboard()
<p aria-live='polite'>{isCopied ? '복사됨' : null}</p>

const { mutate, isPending } = useCreateDesignSystem()
const handleValidSubmit = (values: IGeneratorFormValues) => {
  mutate(values, { onSuccess: ({ id }) => router.push(`/design-systems/${id}`) })
}

// ❌ 훅이 화면을 바꾼다
export const useCreateDesignSystem = () => {
  const router = useRouter()
  return useMutation({ mutationFn: postDesignSystem, onSuccess: ({ id }) => router.push(`/design-systems/${id}`) })
}
```

이유: 같은 훅을 다른 화면에서 쓸 때 숨은 동작이 따라오지 않고, 테스트에서 라우터·알림을 모킹하지 않아도 된다.

검사: code-reviewer

## HOOK-04. 훅 하나는 책임 하나

이름이 하는 일을 다 말해야 한다. "그리고"가 들어가는 훅은 나눈다.
`useState` 하나를 감싸기만 하는 훅은 만들지 않는다. 상태 + 이펙트를 함께 다루거나 두 곳 이상에서 쓸 때 뺀다.

```ts
// ✅
useCopyToClipboard()
useMediaQuery('(min-width: 768px)')

// ❌ 복사, 탭 선택, 정렬을 한 훅에
useExportPanel()
```

검사: code-reviewer

## HOOK-05. 이펙트는 바깥 시스템과 맞출 때만

`useEffect`는 브라우저 API, 구독, 타이머처럼 React 밖의 것과 동기화할 때만 쓴다.
- 파생 값을 state에 복사하는 이펙트를 쓰지 않는다. 렌더링 중에 계산한다.
- 데이터를 이펙트에서 불러오지 않는다. 서버 컴포넌트나 React Query를 쓴다([state.md](state.md) STATE-02).
- 타이머·구독을 만들면 정리 함수에서 해제한다.

```ts
// ✅
const sortedChecks = sortChecks(report.checks)

// ❌ 렌더링이 한 번 더 일어나고, 한 프레임 동안 옛 값이 보인다
const [sortedChecks, setSortedChecks] = useState<IContrastCheckResult[]>([])
useEffect(() => setSortedChecks(sortChecks(report.checks)), [report.checks])
```

```ts
// ✅ '복사됨' 표시를 2초 뒤에 지운다
useEffect(() => {
  if (copiedText === null) return
  const timer = setTimeout(() => setCopiedText(null), COPIED_RESET_MS)
  return () => clearTimeout(timer)
}, [copiedText])
```

검사: Biome `correctness/useExhaustiveDependencies`(warn), code-reviewer

## HOOK-06. 의존성 배열을 속이지 않는다

의존성 경고를 `biome-ignore`로 끄지 않는다. 경고가 나면 값을 이펙트 안으로 옮기거나, 이펙트가 필요한지 다시 본다(HOOK-05).
메모이제이션 규칙은 [components.md](components.md) COMP-07을 훅에도 똑같이 적용한다. 돌려주는 함수를 `useCallback`으로 기본 감싸지 않는다.

검사: Biome `correctness/useExhaustiveDependencies`(warn), code-reviewer

## HOOK-07. 훅의 호출 규칙

훅은 컴포넌트·훅의 최상위에서만 부른다. 조건문·반복문·조기 return 뒤에서 부르지 않는다(COMP-04 순서가 이것을 지켜준다).

검사: Biome `correctness/useHookAtTopLevel`(react 도메인)

## HOOK-08. 위치

| 훅 | 위치 |
|---|---|
| 한 기능의 화면 훅 | `features/<기능>/hooks/useX.ts` |
| 서버 상태 훅 | `features/<기능>/api/useReadX.ts` ([state.md](state.md)) |
| 두 기능 이상이 쓰는 훅 | `lib/hooks/useX.ts` |

검사: code-reviewer
