# 단위·통합 테스트 (UNIT)

Vitest로 쓰는 단위·통합 테스트의 규칙. E2E는 [test-authoring/README.md](../../sensors/test-authoring/README.md)와 [e2e-common.md](../../sensors/test-authoring/e2e-common.md)가 정하고, 단위·E2E의 경계도 그 README의 "단위 테스트와의 경계"를 따른다. 여기서 다시 쓰지 않는다.
무엇을 테스트할지는 각 도메인 문서의 "테스트 기준" 절이 정한다.

> **아직 도입하지 않음**: Testing Library(`@testing-library/react`, `user-event`), DOM 환경(jsdom 등), `src/test/`의 `createQueryWrapper`는 없다. 지금 Vitest 환경은 `node`이고(`apps/web/vitest.config.ts`), 단위 테스트는 순수 로직(`*.util.ts`, 요청 함수, 서버 코드)만 다룬다. 컴포넌트·훅의 화면 동작은 E2E가 증명한다([coverage.md](../../sensors/coverage.md) §2 `WEB-*`).
> 그래서 UNIT-04(컴포넌트 찾기·`userEvent`)와 UNIT-09(`renderHook`·`createQueryWrapper`), UNIT-08의 Zustand·React Query 문장은 도입했을 때의 규칙이다.
> 도입 조건: E2E로 재현하기 어렵거나 너무 느린 컴포넌트·훅 동작(예: 많은 경우의 수를 가진 상호작용)이 생겼을 때. 도입은 [dependencies.md](../../sensors/environment/dependencies.md) 게이트를 거치고, 그때 `createQueryWrapper`는 React Query가 있을 때만 만든다.

## UNIT-01. 종류와 위치

| 종류 | 대상 | 파일 | DB |
|---|---|---|---|
| 단위 | `@dsg/core`, `@dsg/checker`, 유틸, 훅, 컴포넌트 | 대상 옆 `X.test.ts(x)` | 없음 |
| 통합 | 라우트 핸들러 + 서비스 + 저장소 | `route.ts` 옆 `route.integration.test.ts` | 로컬 Postgres ([data.md](../../sensors/environment/data.md)) |

- 통합 테스트는 접미사로 구분해 `yarn test`(DB 없음)와 따로 돈다: `yarn db:start && yarn workspace @dsg/web test:integration`. 라우트 핸들러를 `Request` 객체로 직접 부른다(HTTP 서버를 띄우지 않는다). 공용 도구는 `apps/web/src/test/integration/`.
- 테스트 파일은 대상과 같은 폴더에 둔다([files.md](files.md) FILE-09).

검사: code-reviewer

## UNIT-02. 이름

- `describe`: 대상 이름 + 스펙 ID. 중첩은 2단계까지.
- `it`: 한국어 한 문장, `조건이면 결과다` 꼴.

```ts
// ✅
describe('normalizeInput (INPUT-01~03)', () => {
  it('#ABC를 넣으면 #aabbcc로 정규화한다', () => { /* ... */ })
  it('general 도메인이면 priceConvention을 결과에서 뺀다', () => { /* ... */ })
})

// ❌ 무엇을 확인하는지 알 수 없다
it('works', () => {})
it('정규화', () => {})
```

검사: code-reviewer

## UNIT-03. 준비 · 실행 · 확인 (AAA)

세 구역을 빈 줄로 나눈다. `// 준비`·`// 실행` 같은 이름표 주석은 달지 않는다. 실행은 한 번, 확인은 한 가지 동작에 대해서만.

테스트 주석은 [comments.md](comments.md) CMT-02 목록 안에서만 단다. 주로 기대값의 출처(외부 계산기 URL, 스펙 표), 준비 데이터를 그 값으로 고른 이유, 허용 오차의 이유다.

```ts
it('보정이 불가능한 쌍을 주입하면 fail과 passed: false를 남긴다', () => {
  const tokens = createTokens(createPalettes(FINANCE_KR_INPUT), FINANCE_KR_INPUT)
  const pairs = [IMPOSSIBLE_PAIR]

  const { report } = checkAndAdjust(tokens, pairs)

  expect(report.passed).toBe(false)
  expect(report.checks.map(check => check.status)).toEqual(['fail', 'fail'])
})
```

검사: code-reviewer

## UNIT-04. 컴포넌트는 사용자가 보는 대로 찾는다

- 찾는 순서: `getByRole(role, { name })` → `getByLabelText` → `getByText` → `getByTestId`. 이유와 test id 이름 규칙은 [e2e-common.md](../../sensors/test-authoring/e2e-common.md) §4와 같다.
- 조작은 `userEvent`로 한다. `fireEvent`는 `userEvent`로 만들 수 없는 이벤트에만 쓴다.
- 비동기 결과는 `findBy*`·`waitFor`로 기다린다. 시간을 정해 기다리지 않는다.
- 구현 세부(state 값, 클래스 이름, 하위 컴포넌트 호출 여부)를 확인하지 않는다. 화면에 보이는 것과 접근성 속성을 확인한다.

```tsx
// ✅
await user.click(screen.getByRole('button', { name: '복사' }))
expect(await screen.findByText('복사됨')).toBeInTheDocument()

// ❌
fireEvent.click(container.querySelector('.copy-btn')!)
expect(setCopiedText).toHaveBeenCalled()
```

검사: code-reviewer

## UNIT-05. 스냅샷은 core 결과물에만

스냅샷은 `@dsg/core`가 만든 결과물 파일에만 쓴다(`OUT-01` 대표 입력 2개, `DONE-02`). 파일마다 `toMatchFileSnapshot`으로 실제 파일처럼 저장해 리뷰에서 읽을 수 있게 한다.
컴포넌트·API 응답에는 스냅샷을 쓰지 않는다. 확인할 값을 단언으로 적는다.

```ts
// ✅
for (const file of result.files) {
  await expect(file.content).toMatchFileSnapshot(`__snapshots__/finance-kr/${file.path}`)
}

// ❌
expect(render(<ContrastReport report={report} />).container).toMatchSnapshot()
```

검사: code-reviewer (`grep -rn "toMatchSnapshot\|toMatchInlineSnapshot" apps packages`가 0건)

## UNIT-06. fixture는 `__fixtures__`에

- 여러 테스트가 쓰는 입력·기대값은 테스트 옆 `__fixtures__/`에 둔다. 이름은 내용을 말한다: `financeKrInput.ts`, `impossiblePair.ts`.
- 외부 형식(shadcn 레지스트리 스키마 등)을 저장한 fixture에는 출처 URL과 받은 날짜를 적는다([mocking.md](../../sensors/environment/mocking.md)).
- checker의 통과·실패 샘플은 `packages/checker/fixtures/`에 둔다(`DONE-03`, Biome 검사 제외 경로).

검사: code-reviewer

## UNIT-07. 모킹보다 주입

- 바깥 기능은 인자로 가짜를 넘긴다(해시, 시계, `fetch`). 원칙은 [mocking.md](../../sensors/environment/mocking.md).
- `vi.mock`은 주입할 수 없는 모듈(`next/navigation` 등)에만 쓴다.
- `@dsg/core`는 모킹하지 않는다. 순수하고 빠르므로 진짜를 쓴다.

```ts
// ✅
const id = await createDesignSystemId(input, fakeHash)
// ❌
vi.mock('@dsg/core', () => ({ generate: vi.fn() }))
```

검사: code-reviewer

## UNIT-08. 테스트도 결정적이어야 한다

- 실제 시각·난수에 기대지 않는다. 시간이 필요하면 `vi.useFakeTimers()`를 쓰고 `afterEach`에서 `vi.useRealTimers()`로 되돌린다.
- 테스트끼리 상태를 나누지 않는다. Zustand 스토어는 `beforeEach`에서 `reset()`을 부르고, React Query는 테스트마다 새 `QueryClient`(`retry: false`)를 만든다.
- 실행 순서를 바꿔도 통과해야 한다.

검사: code-reviewer

## UNIT-09. 훅 테스트

`renderHook`으로 돌리고, Provider가 필요하면 `src/test/`의 공용 래퍼(`createQueryWrapper`)를 쓴다. 테스트 파일마다 래퍼를 새로 정의하지 않는다.

```ts
const { result } = renderHook(() => useCreateDesignSystem(), { wrapper: createQueryWrapper() })
```

검사: code-reviewer

## UNIT-10. 집중 실행을 커밋하지 않는다

`it.only`, `describe.only`를 커밋하지 않는다. `skip`은 태스크 ID 주석과 함께만 쓴다([comments.md](comments.md) CMT-04).

검사: Biome `suspicious/noFocusedTests`(error)

## UNIT-11. 스펙의 "테스트 기준"을 빠짐없이

도메인 문서 "테스트 기준"의 항목마다 `it`이 하나 이상 있어야 한다. 경계값(2자·32자·33자 이름, `#abc`·`#abcd`)은 `it.each` 표로 쓴다.

```ts
it.each([
  ['ab', true],
  ['a'.repeat(32), true],
  ['a'.repeat(33), false],
])('이름이 %s이면 통과 여부는 %s다 (INPUT-02)', (name, isValid) => { /* ... */ })
```

검사: code-reviewer, [coverage.md](../../sensors/coverage.md)
