# 상태 (STATE)

상태를 어디에 둘지, React Query와 Zustand를 어떻게 쓸지 정한다. 이름은 [naming.md](naming.md) NAME-07, 훅 일반 규칙은 [hooks.md](hooks.md).

> **아직 도입하지 않음**: React Query와 Zustand는 `apps/web` 의존성에 없다. 지금 구조는 다음과 같다.
> - 서버 상태: 페이지가 보여줄 데이터는 서버 컴포넌트가 서비스 함수로 읽는다(STATE-02). 클라이언트 요청은 `features/generator/api/designSystemApi.ts`의 `postDesignSystem`(fetch 한 곳)뿐이고, 화면은 그것을 감싼 `useCreateDesignSystem`(`useState`로 `useMutation`과 같은 모양 `mutate`·`isPending`·`error`)을 부른다.
> - UI 상태: URL과 `useState`로 해결된다. 공유 스토어가 없다.
>
> 지금 적용되는 규칙: STATE-01(2·5칸의 라이브러리 부분 제외), STATE-02, STATE-03(컴포넌트가 `fetch`를 직접 부르지 않고 `api/`의 함수·훅을 부른다), STATE-05. STATE-04·06(React Query)과 STATE-07~10(Zustand)은 도입했을 때의 규칙이다.
>
> 도입 조건(둘 다 [dependencies.md](../../sensors/environment/dependencies.md) 게이트를 거친다):
> - React Query: 클라이언트에서 같은 서버 데이터를 다시 불러오거나, 캐시·무효화·재시도가 필요한 화면이 생겼을 때. 도입하면 `useCreateDesignSystem`을 `useMutation`으로 바꾸고 호출부는 그대로 둔다.
> - Zustand: 서로 떨어진 컴포넌트 둘 이상이 같은 UI 상태를 쓰고, URL·props·`useState` 끌어올리기로 풀리지 않을 때.

## STATE-01. 상태를 둘 곳은 위에서부터 고른다

| 순서 | 상태의 성격 | 둘 곳 | 예 |
|---|---|---|---|
| 1 | 공유·새로 고침해도 남아야 한다 | URL (경로·검색 파라미터) | `/design-systems/<id>` (`WEB-02`) |
| 2 | 서버에 있는 데이터 | 서버 컴포넌트에서 읽기, 필요하면 React Query | 생성 결과 |
| 3 | 폼 입력 | React Hook Form ([forms.md](forms.md)) | 브랜드 색, 이름 |
| 4 | 한 컴포넌트 안의 UI 상태 | `useState` | 펼침 여부 |
| 5 | 여러 컴포넌트가 함께 쓰는 UI 상태 | Zustand (기능당 스토어 하나) | 선택한 결과물 파일 탭 |

- 위 칸으로 해결되면 아래 칸을 쓰지 않는다.
- React Context로 상태를 공유하지 않는다. Context는 라이브러리 Provider(`QueryClientProvider`, `FormProvider`)에만 쓴다.

검사: code-reviewer

## STATE-02. 읽기는 서버 컴포넌트가 먼저

- 페이지가 처음 보여줄 데이터는 서버 컴포넌트에서 서비스 함수로 읽는다([server.md](server.md) SRV-07).
- React Query 조회(`useReadX`)는 사용자 조작으로 클라이언트에서 다시 불러야 하는 데이터에만 쓴다.
- `useEffect` 안에서 `fetch`하지 않는다.

검사: code-reviewer

## STATE-03. 컴포넌트는 서버 상태 훅만 부른다

컴포넌트는 `useQuery`·`useMutation`·`fetch`를 직접 부르지 않는다. `features/<기능>/api/`의 훅을 부른다.

```
features/generator/api/
  designSystemApi.ts           # 요청 함수: getDesignSystem, postDesignSystem
  designSystemKeys.ts          # 키 팩토리
  useCreateDesignSystem.ts     # 변경 훅
```

```ts
// ✅ features/generator/api/useCreateDesignSystem.ts
export const useCreateDesignSystem = () => useMutation({ mutationFn: postDesignSystem })

// ❌ 컴포넌트 안
const mutation = useMutation({ mutationFn: (values: IGeneratorFormValues) => fetch('/api/design-systems', { method: 'POST', body: JSON.stringify(values) }) })
```

- 훅은 React Query 결과 객체를 그대로 돌려준다. `data`를 꺼내 다시 감싸지 않는다.
- 요청 함수는 응답이 `ok`가 아니면 `IErrorResponse`(`API-07`)를 담은 오류를 던진다. 화면은 `error.message`를 보여준다(`WEB-02`).
- 두 기능 이상이 같은 리소스를 쓰면 `api/` 파일을 `lib/api/`로 올린다.

검사: code-reviewer

## STATE-04. 쿼리 키는 팩토리에서만

키는 리소스별 팩토리에서만 만든다. 컴포넌트·훅에 배열 리터럴 키를 쓰지 않는다. 무효화도 같은 팩토리를 쓴다.

```ts
// ✅ designSystemKeys.ts
export const designSystemKeys = {
  all: ['design-systems'] as const,
  detail: (id: string) => [...designSystemKeys.all, 'detail', id] as const,
}

useQuery({ queryKey: designSystemKeys.detail(id), queryFn: () => getDesignSystem(id) })
queryClient.invalidateQueries({ queryKey: designSystemKeys.all })

// ❌
useQuery({ queryKey: ['design-system', id], queryFn: () => getDesignSystem(id) })
queryClient.invalidateQueries({ queryKey: ['design-systems'] })
```

- 키의 첫 칸은 API 경로의 리소스 이름(`design-systems`)이다.
- 키에 URL 문자열을 통째로 넣지 않는다.

검사: code-reviewer (`grep -rn "queryKey: \[" apps/web/src`가 0건)

## STATE-05. 화면 반응은 호출하는 쪽에서

이동·알림처럼 화면에 관한 `onSuccess`·`onError`는 훅 정의가 아니라 `mutate(values, { onSuccess })` 호출에 넣는다([hooks.md](hooks.md) HOOK-03).
캐시 무효화처럼 데이터에 관한 처리만 훅 정의에 둔다.

검사: code-reviewer

## STATE-06. QueryClient는 한 곳에서 만든다

- Provider와 기본 옵션은 `lib/query/`에 둔다. 클라이언트 컴포넌트 안에서 `useState(() => new QueryClient(...))`로 만든다. 모듈 최상위에서 만들지 않는다(서버 렌더링 중 요청끼리 캐시를 공유한다).
- `staleTime`·`retry`는 기본 옵션에서 정한다. 훅마다 바꾸려면 이유 주석을 단다.

검사: code-reviewer

## STATE-07. Zustand 스토어 모양

기능당 스토어 하나, 파일 `features/<기능>/use<기능>Store.ts`. 상태와 액션 interface를 나누고, 초기 상태 상수와 `reset` 액션을 둔다.

```ts
import { create } from 'zustand'

import type { Nullable } from '@/lib/types'

interface IExportState {
  selectedPath: Nullable<string>
}

interface IExportActions {
  selectFile: (path: string) => void
  reset: () => void
}

const INITIAL_EXPORT_STATE: IExportState = {
  selectedPath: null,
}

export const useExportStore = create<IExportState & IExportActions>()(set => ({
  ...INITIAL_EXPORT_STATE,
  selectFile: path => set({ selectedPath: path }),
  reset: () => set(INITIAL_EXPORT_STATE),
}))
```

- 미들웨어(`persist`, `devtools`, `immer`)는 기본으로 쓰지 않는다. 필요하면 이유를 커밋 본문에 적는다.
- 기능 화면을 떠날 때 루트 컴포넌트에서 `reset`을 부른다: `useEffect(() => () => reset(), [reset])`.

검사: code-reviewer

## STATE-08. 스토어는 항상 선택자로 읽는다

스토어 전체를 구독하지 않는다. 값 하나는 선택자, 여러 개는 `useShallow`.

```ts
// ✅
const selectedPath = useExportStore(s => s.selectedPath)
const { selectedPath, selectFile } = useExportStore(useShallow(s => ({ selectedPath: s.selectedPath, selectFile: s.selectFile })))

// ❌ 상관없는 값이 바뀌어도 다시 렌더링된다
const { selectedPath } = useExportStore()
const store = useExportStore(s => s)
```

검사: code-reviewer (`grep -rnE "use[A-Z]\w*Store\(\)" apps/web/src`가 0건)

## STATE-09. 스토어에 넣지 않는 것

- 서버 데이터(`IDesignSystemResponse`, 리포트, 파일 목록). props나 React Query로 받는다.
- 다른 상태에서 계산되는 값. 선택자나 렌더링 중에 계산한다.
- 폼 입력. React Hook Form이 가진다.

```ts
// ❌
interface IExportState { files: IGeneratedFile[]; selectedFile: Nullable<IGeneratedFile> }
// ✅ 경로만 들고, 파일은 props의 files에서 찾는다
interface IExportState { selectedPath: Nullable<string> }
```

검사: code-reviewer

## STATE-10. 스토어는 클라이언트 이벤트에서만 바꾼다

모듈 최상위 스토어는 서버에서 요청끼리 공유된다. 렌더링 중이나 서버 컴포넌트에서 `set`·`setState`를 부르지 않는다. 이벤트 핸들러와 이펙트에서만 바꾼다.
서버에서 정한 초기값이 필요하면 스토어가 아니라 props로 내린다.

검사: code-reviewer
