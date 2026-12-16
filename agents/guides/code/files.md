# 파일과 폴더 (FILE)

파일을 어떻게 나누고 이름 붙이고 어디에 두는지 정한다. 저장소 전체 배치와 패키지 의존 방향은 [structure.md](../structure.md)가 정본이고, 이 파일은 그 안쪽의 규칙이다.

## FILE-01. 파일 이름

| 파일 | 형식 | 예 |
|---|---|---|
| 컴포넌트 | PascalCase.tsx | `ContrastReportTable.tsx` |
| 훅 | `useX.ts` (파일 이름 = 훅 이름) | `useCopyToClipboard.ts` |
| Zustand 스토어 | `use<기능>Store.ts` | `useExportStore.ts` |
| 그 밖의 `.ts` | camelCase | `designSystemKeys.ts`, `designSystemRepository.ts` |
| 접미사 파일 (FILE-02) | 주인의 이름 + 접미사. 컴포넌트에 딸리면 PascalCase, 기능에 딸리면 camelCase | `ContrastReportTable.constant.ts`, `report.util.ts` |

예외 (이 목록 밖의 예외는 없다):
- Next.js 특수 파일은 Next가 정한 이름: `page.tsx`, `layout.tsx`, `route.ts`, `loading.tsx`, `error.tsx`, `not-found.tsx`
- `components/ui/`는 shadcn CLI가 만든 이름(kebab-case) 그대로 둔다.
- 도메인 문서가 경로를 정한 파일은 그 경로를 따른다(예: `packages/checker/src/check-design-rules.mjs`, `CHK-07`).
- 결과물 경로(`src/components/domain/status-badge.tsx`, `OUT-01`)는 대상 프로젝트의 파일이다. 이 저장소의 이름 규칙을 적용하지 않는다.

검사: code-reviewer (자동화 후보: Biome `style/useFilenamingConvention`)

## FILE-02. 접미사로 나눈다 (단수형만)

| 접미사 | 담는 것 | 예 |
|---|---|---|
| `X.interface.ts` | 2개 이상 파일이 쓰는 interface·type | `report.interface.ts` |
| `X.constant.ts` | UPPER_SNAKE 상수 | `generator.constant.ts` |
| `X.schema.ts` | zod 스키마와 파생 타입 | `exportSettings.schema.ts` |
| `X.util.ts` | 순수 함수 | `report.util.ts` |
| `X.test.ts(x)` | 테스트 ([testing-unit.md](testing-unit.md)) | `report.util.test.ts` |

- ❌ 복수형과 다른 이름: `.interfaces.ts`, `.constants.ts`, `.types.ts`, `.helpers.ts`, `.utils.ts`
- ❌ 스타일 파일: `.styles.ts`, `.styled.ts`, `.css.ts`. 스타일은 Tailwind 클래스로 컴포넌트 안에 둔다.
- ❌ 훅 여러 개를 담는 `X.hooks.ts`. 훅은 파일 하나에 하나다.

검사: code-reviewer

## FILE-03. 나누는 시점

처음에는 한 파일에 쓴다. 아래 중 하나가 참일 때만 나눈다.
1. 같은 interface·상수·함수를 **2개 이상 파일**이 쓴다 → 접미사 파일로 옮긴다.
2. 컴포넌트 파일이 **200줄**을 넘는다 → 하위 컴포넌트를 먼저 떼고, 그다음 상수 → 유틸 순으로 뗀다.

```
// ✅ 한 곳에서만 쓰는 props와 상수는 컴포넌트 파일 안에
features/report/components/ContrastSummary.tsx

// ❌ 한 곳에서만 쓰는데 미리 나눔
features/report/components/ContrastSummary/ContrastSummary.tsx
features/report/components/ContrastSummary/ContrastSummary.interface.ts   // IContrastSummaryProps 하나뿐
```

검사: code-reviewer

## FILE-04. 폴더 이름

| 폴더 | 형식 | 예 |
|---|---|---|
| `app/` 아래 라우트 | kebab-case, 동적 구간은 `[id]` | `app/api/design-systems/[id]/` |
| 컴포넌트 폴더 | PascalCase, **형제 파일이 있을 때만** | `ContrastReportTable/` |
| 그 밖 | camelCase | `features/report/`, `server/repositories/` |

```
// ✅ 형제 파일이 있어서 폴더로 묶음
components/ContrastReportTable/
  ContrastReportTable.tsx
  ContrastReportTable.test.tsx
  ContrastReportTable.util.ts

// ❌ 파일 하나뿐인 폴더
components/ContrastSummary/ContrastSummary.tsx
```

검사: code-reviewer

## FILE-05. 기능 폴더 배치

```
features/<기능>/
  components/            # 이 기능의 컴포넌트
  hooks/                 # 화면 훅 (hooks.md)
  api/                   # 쿼리·변경 훅, 요청 함수, 키 팩토리 (state.md)
  use<기능>Store.ts       # Zustand, 필요할 때만, 기능당 하나 (state.md)
  <기능>.constant.ts      # 기능 전체가 쓰는 상수
  <기능>.schema.ts        # 폼 스키마, core 스키마로 충분하면 만들지 않는다 (forms.md)
```

- 빈 폴더를 미리 만들지 않는다. 파일이 생길 때 만든다.
- 두 기능 이상이 쓰는 것은 기능 밖으로 올린다: 컴포넌트 → `components/`, 함수·훅 → `lib/`.

검사: code-reviewer

## FILE-06. 다른 기능의 파일을 import하지 않는다

`features/a`는 `features/b`의 파일을 import하지 않는다. 함께 쓰는 것은 FILE-05대로 올린다. 여러 기능을 조립하는 것은 `app/`의 라우트 파일이다.

```ts
// ✅ app/design-systems/[id]/page.tsx — 라우트가 조립한다
import ContrastReport from '@/features/report/components/ContrastReport'
import FileExport from '@/features/export/components/FileExport'

// ❌ features/export/components/FileExport.tsx
import { sortChecks } from '@/features/report/report.util'
```

검사: code-reviewer (자동화 후보: Biome `style/noRestrictedImports`)

## FILE-07. 경로 별칭

- `apps/web` 안에서 폴더 경계를 넘으면 `@/`, 같은 폴더면 `./`, 같은 기능 안에서는 `../` 한 단계까지.
- 패키지 안에서는 상대 경로만. 깊이 제한과 별칭 표는 [structure.md](../structure.md) §4.
- `@dsg/core`는 패키지 이름으로만 import한다. ❌ `@dsg/core/src/palette`, ❌ `../../packages/core/src`.

검사: code-reviewer, tsc (패키지 `exports` 밖 경로는 해석 실패)

## FILE-08. barrel(`index.ts`)

- `apps/web`에는 재export용 `index.ts`를 만들지 않는다. 파일을 직접 import한다.
- 패키지는 진입점 `src/index.ts` 하나만 두고, 공개할 이름을 하나씩 적는다. ❌ `export * from './palette'`

검사: code-reviewer (자동화 후보: Biome `performance/noBarrelFile`, `performance/noReExportAll`)

## FILE-09. 함께 바뀌는 파일은 함께 둔다

테스트, fixture, 한 컴포넌트만 쓰는 하위 컴포넌트는 대상 파일 옆에 둔다. 최상위 `tests/`·`types/`·`constants/` 폴더를 만들지 않는다.
예외는 E2E(`e2e/`, [e2e-common.md](../../sensors/test-authoring/e2e-common.md))와 checker fixture(`packages/checker/fixtures/`, `DONE-03`)다.

검사: code-reviewer
