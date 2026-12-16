# 코드 스타일 가이드

`apps/web`, `packages/core`, `packages/checker`의 코드를 쓰고 리뷰할 때 따르는 규칙이다. 규칙마다 ID(`COMP-05` 등)가 있고, 리뷰·커밋은 이 ID로 규칙을 가리킨다.

> 활성 조건: 앱·패키지 코드가 생긴 뒤부터 적용한다. 그 전에는 문서만 유지한다.

- **우선순위**: 도메인 문서([domain/](../domain/README.md))가 경로·이름·형식을 정했으면 그것이 먼저다. 이 가이드는 도메인 문서가 정하지 않은 부분을 정한다.
- **바꾸는 법**: 규칙과 다르게 써야 하면 코드보다 이 폴더를 고치는 커밋을 먼저 낸다. 조용히 예외를 만들지 않는다.
- **생성 결과물 제외**: `@dsg/core`가 만드는 대상 프로젝트용 코드(`OUT-*`)에는 이 가이드를 적용하지 않는다.

## 1. 무엇을 읽나

| 파일 | ID | 이럴 때 읽는다 |
|---|---|---|
| [naming.md](naming.md) | `NAME` | 변수·함수·타입·훅·스토어·쿼리 키 이름을 지을 때 |
| [files.md](files.md) | `FILE` | 파일을 만들거나 나누거나 옮길 때, import 경로를 쓸 때 |
| [typescript.md](typescript.md) | `TS` | 타입을 선언하거나 `as`·`any`·`!`를 쓰고 싶을 때 |
| [components.md](components.md) | `COMP` | 컴포넌트, `page.tsx`·`layout.tsx`를 쓸 때, `'use client'`를 붙일지 정할 때 |
| [hooks.md](hooks.md) | `HOOK` | 커스텀 훅을 만들거나 `useEffect`를 쓸 때 |
| [state.md](state.md) | `STATE` | 상태를 어디 둘지 정할 때, React Query·Zustand를 쓸 때 |
| [forms.md](forms.md) | `FORM` | 폼, zod 스키마를 쓸 때 |
| [server.md](server.md) | `SRV` | 라우트 핸들러, 서비스, 저장소, DB, 환경변수를 다룰 때 |
| [core-package.md](core-package.md) | `CORE` | `@dsg/core`, `@dsg/checker`를 고칠 때 |
| [comments.md](comments.md) | `CMT` | 주석을 달지 말지 정할 때(기본은 없음, 다는 경우는 닫힌 목록), JSDoc, TODO, 검사 끄기 주석 |
| [testing-unit.md](testing-unit.md) | `UNIT` | 단위·통합 테스트를 쓸 때 (E2E는 [test-authoring](../../sensors/test-authoring/README.md)) |

폴더 배치와 패키지 의존 방향은 [structure.md](../structure.md)에 있다.

## 2. 포맷은 Biome가 정한다

들여쓰기, 따옴표(JSX 포함 작은따옴표), 세미콜론 없음, 줄 폭 150, trailing comma `es5`, 화살표 괄호 생략, import 그룹 순서(react·next → `@dsg` → 외부 패키지 → `@/` → 상대 경로)는 루트 `biome.json`이 정한다.
손으로 맞추지 않고 `yarn format`을 돌린다. 이 가이드는 Biome가 정하지 못하는 것만 다룬다.

## 3. 가장 중요한 11가지

리뷰를 요청하기 전에 스스로 확인한다.

- [ ] 1. 기능 컴포넌트와 라우트 파일은 `export default function Name({ a, b }: INameProps)`다. `React.FC`·`forwardRef`가 없다. (COMP-01, COMP-03)
- [ ] 2. 객체 모양은 `interface IXxx`, 유니온·파생은 `type TXxx`다. enum 대신 `as const` 상수와 파생 유니온을 쓴다. (NAME-02, TS-01, TS-02)
- [ ] 3. `any`, 테스트 밖의 `!`, 이유 주석 없는 `as`가 없다. (TS-04, TS-05, TS-06)
- [ ] 4. JSX의 `&&` 왼쪽은 불리언이다. 숫자·문자열이면 비교식이나 삼항 + `null`이다. (COMP-05)
- [ ] 5. `useMemo`·`useCallback`·`memo`는 이유 주석이 있는 곳에만 있다. (COMP-07)
- [ ] 6. 훅은 객체를 돌려주고, 알림·이동 같은 화면 부수효과를 일으키지 않는다. (HOOK-02, HOOK-03)
- [ ] 7. 컴포넌트는 `useQuery`·`useMutation`·`fetch`를 직접 부르지 않는다. 쿼리 키는 팩토리에서만 만든다. (STATE-03, STATE-04 — React Query는 아직 도입하지 않음, state.md 머리)
- [ ] 8. Zustand는 선택자로만 읽고, 서버 데이터를 담지 않는다. (STATE-08, STATE-09 — Zustand는 아직 도입하지 않음)
- [ ] 9. `server/` 파일은 `server-only`를 import하고, 라우트 핸들러는 검증 → 서비스 → 응답 변환만 하며, 오류는 `API-07` 모양 하나다. (SRV-01, SRV-03, SRV-04)
- [ ] 10. `@dsg/core`는 시각·난수·로케일·환경 값을 쓰지 않고, 반올림은 출력할 때 한 번만 한다. (CORE-02, CORE-05)
- [ ] 11. 새 주석은 모두 CMT-02 목록(이유·출처·검사 끄기 이유·TODO(T#)·스펙 상수 ID 등)에 든다. 파일 머리 설명, 요약 JSDoc, 필드마다 단 설명이 없다. (CMT-02, CMT-10)

## 4. 무엇이 자동으로 검사되나

`yarn lint`는 `--diagnostic-level=error`로 돈다. **Biome warn 규칙은 lint를 실패시키지 않는다.** 편집기와 `yarn format` 출력에서 보고, 리뷰에서 잡는다.

| 검사 수단 | 규칙 |
|---|---|
| Biome error (`yarn lint` 실패) | NAME-03 `style/useAsConstAssertion` · TS-10 `style/useImportType` · TS-13 `style/useDefaultParameterLast` · HOOK-07 `correctness/useHookAtTopLevel`(biome.json의 react 도메인 recommended, `apps/web`에 react 의존성이 있어 켜져 있음) · SRV-10, CORE-10 `style/useNodejsImportProtocol` · UNIT-10 `suspicious/noFocusedTests` · CMT-06 이유 없는 `biome-ignore` |
| Biome warn (lint 통과, 리뷰에서 확인) | TS-04 `suspicious/noExplicitAny` · HOOK-05, HOOK-06 `correctness/useExhaustiveDependencies` |
| tsc (`yarn typecheck`) | TS-03 · TS-07 · TS-09 · TS-10(`verbatimModuleSyntax`) · FILE-07 · FORM-01 · FORM-02 · SRV-04(`code` 유니온) · SRV-05 · CORE-03 · CORE-08 |
| Next.js 빌드 | COMP-09 · SRV-01 |
| checker (`WEB-07`) | COMP-11 |
| 테스트 | CORE-01 · CORE-02 · CORE-04 · CORE-05 · CORE-09(스냅샷) · SRV-04(통합) · FORM-08(E2E) · CORE-10(fixture) |
| grep (규칙 본문에 명령이 있음, 리뷰 때 실행) | STATE-04 · STATE-08 · SRV-01 · SRV-08 · SRV-09 · CORE-02 · CMT-04 · UNIT-05 |
| code-reviewer만 | 위에 없는 모든 규칙 (NAME-01·02·04~09, FILE-01~06·08·09, TS-01·02·05·06·08·11·12, COMP-01~08·10·12, HOOK-01~04·08, STATE-01~03·05~07·09·10, FORM-03~07·09, SRV-02·03·06·07·11, CORE-06·07, CMT-01~03·05·07~10, UNIT-01~04·06~09·11) |

한 규칙이 여러 칸에 있으면 모두 적용된다. 자동 검사가 있는 규칙도 리뷰에서 다시 본다.

### 자동화 후보

아래 Biome 규칙(2.3.11에 있음)을 켜면 리뷰에서만 잡던 규칙이 자동이 된다. 켜는 것은 `biome.json`을 고치는 별도 커밋으로 한다.

| 규칙 | Biome |
|---|---|
| TS-02 | `style/noEnum` |
| TS-06 | `style/noNonNullAssertion` (테스트 파일은 `overrides`로 끔) |
| TS-01 | `style/useConsistentTypeDefinitions` |
| COMP-03 | `nursery/noReactForwardRef` |
| COMP-05 | `nursery/noLeakedRender` |
| COMP-06 | `style/noNestedTernary` |
| FILE-01 | `style/useFilenamingConvention` |
| FILE-06, SRV-02 | `style/noRestrictedImports` |
| FILE-08 | `performance/noBarrelFile`, `performance/noReExportAll` |
| SRV-11 | `nursery/noFloatingPromises` |
| CMT-06 | `suspicious/noTsIgnore` |

## 5. 참고한 원칙

규칙의 방향은 Toss의 [Frontend Fundamentals](https://frontend-fundamentals.com)(MIT 라이선스)가 말하는 좋은 코드의 네 기준을 참고했다. 문장은 이 저장소에 맞게 새로 썼다.

| 기준 | 뜻 (우리 말로) | 이 가이드에서 |
|---|---|---|
| 가독성 | 위에서 아래로 한 번에 읽힌다 | COMP-04 본문 순서, COMP-06 조건에 이름, NAME-03 매직 넘버에 이름 |
| 예측 가능성 | 이름과 모양만 보고 동작을 맞힐 수 있다 | NAME-06 동사의 뜻, HOOK-02 객체 반환, HOOK-03 숨은 부수효과 금지 |
| 응집도 | 함께 바뀌는 것은 함께 있다 | FILE-05 기능 폴더, FILE-09 옆에 두기, FORM-03 스키마 한 벌 |
| 결합도 | 고칠 때 영향이 퍼지지 않는다 | FILE-06 기능 간 import 금지, HOOK-04 책임 하나, STATE-08 선택자 구독 |
