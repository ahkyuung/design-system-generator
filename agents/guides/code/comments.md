# 주석 (CMT)

**기본값은 주석 없음이다.** 이름·타입·테스트로 말할 수 있는 것은 코드로 말한다. 주석은 CMT-02의 목록에 드는 경우에만 달고, 목록 밖의 주석은 리뷰에서 지운다.

## 기준선과 목표

참고 저장소를 같은 방법(빈 줄 제외, `//`·`/* */`·JSX `{/* */}` 줄 수 ÷ 전체 줄 수)으로 잰 값을 기준선으로 둔다. 근거: `.harness/style-evidence/07-comments.md`.

| | 참고 저장소 | 우리 목표 |
|---|---|---|
| 소스(`.ts`·`.tsx`·`.mjs`, 테스트 제외) 주석 줄 비율 | 3.5% | 3.5% 이하. 결과물 검사 스크립트의 JSDoc 타입 표기 줄(CORE-10)은 빼고 센다 |
| 주석이 하나라도 있는 소스 파일 | 31% | 35% 이하 |
| 테스트 주석 줄 비율 | 3.3% | 3% 안팎 |

숫자를 맞추려고 출처·우회 이유를 지우지 않는다. 대신 한 줄로 짧게 쓴다.

## CMT-01. 한국어로 쓴다

주석, JSDoc 설명, 테스트 이름은 한국어다. 식별자·스펙 ID·코드 조각·URL은 원문 그대로 둔다.

```ts
// ✅ 고정 글자색이면 배경 쪽을 옮김 (CON-03)
// ❌ If foreground is fixed, move background
```

검사: code-reviewer

## CMT-02. 주석을 다는 경우 (닫힌 목록)

아래 중 하나일 때만 단다. 한두 줄로 쓰고, "무엇을 하는가"가 아니라 "왜 이렇게 해야 하는가"를 적는다.

| # | 경우 | 예 |
|---|---|---|
| 1 | **코드만 봐서는 알 수 없는 이유**: 일부러 한 우회, 외부 도구·브라우저·라이브러리의 제약, 호출 순서 의존, 경계값·허용 오차를 그 값으로 둔 이유. 모르고 고치면 깨지는 것 | `// 쉬는 연결이 끊기면 풀이 'error'를 내고, 처리하지 않으면 프로세스가 죽음` |
| 2 | **외부 출처**: 공식·행렬·상수·시험값을 옮겼으면 출처 URL 한 줄 | `/** @see https://bottosson.github.io/posts/oklab/ (linear_srgb_to_oklab) */` |
| 3 | **검사 끄기·단언·메모이제이션의 이유** | CMT-06, CMT-09 |
| 4 | **`TODO(T#)`** | CMT-04 |
| 5 | **스펙 숫자·표·문구를 옮긴 상수의 스펙 ID** | CMT-03 |
| 6 | **함께 고쳐야 하는 사본**: 같은 구현·값이 다른 파일에도 있어 한쪽만 고치면 어긋나는 곳 | `// 생성 템플릿과 같은 구현` |
| 7 | **가져온 코드를 원본과 다르게 고친 기록** (shadcn `components/ui/*`, [ui/components.md](../ui/components.md)) | 파일 맨 위 `수정:` 목록 |
| 8 | **이름·타입으로 드러나지 않는 단위·범위** (틀리게 쓰기 쉬운 것만) | `/** L은 0~1 */` |
| 9 | **도구가 읽는 표지**: `// @ts-check`, `.mjs`의 JSDoc 타입 표기(CORE-10), E2E `// covers:`, `/* @vite-ignore */` | |
| 10 | **사용자 프로젝트에 그대로 나가는 파일의 사용 안내** (결과물 검사 스크립트 머리 두 줄) | |
| 11 | **구역 표시** | CMT-08 |

테스트에서는 1·2가 주로 쓰인다: 기대값의 출처(외부 계산기 URL, 스펙 표, API 응답), 준비 데이터를 그 값으로 고른 이유, 허용 오차의 이유.

```ts
// ✅ 이유 (1)
// PAL-05: 무채색의 색상각은 입력마다 흔들리는 값이라 결과에 섞이지 않게 0으로 고정
const hue = isAchromatic ? 0 : color.h

// ❌ 코드를 다시 읽어 준다
// 무채색이면 hue를 0으로 한다
const hue = isAchromatic ? 0 : color.h
```

검사: code-reviewer

## CMT-03. 스펙 ID는 정해진 곳에만

스펙 ID를 적는 곳은 넷이다.

1. 테스트 이름(`describe`·`it`, [testing-unit.md](testing-unit.md) UNIT-02)
2. E2E 헤더 `// covers:` ([e2e-common.md](../../sensors/test-authoring/e2e-common.md) §2)
3. 스펙의 숫자·표·문구를 옮긴 상수 정의 바로 위 한 줄. 설명이 이름을 되풀이하면 ID만 적는다
4. 다른 이유로 다는 주석(CMT-02) 안에서 근거로 드는 ID

함수·컴포넌트·타입·필드 설명에 "(WEB-03)"처럼 ID를 붙이지 않는다.

이유: 스펙 → 코드 추적은 테스트 이름과 `covers:`가 맡는다(ID를 grep하면 테스트가 나오고, 테스트가 구현을 부른다). 상수의 ID는 스펙 표가 바뀔 때 고칠 값을 grep 한 번에 찾게 한다. 함수 설명마다 ID를 달면 스펙이 바뀌어도 주석만 남아 틀린 안내가 된다.

```ts
// ✅ 스펙 숫자 상수
/** CON-03 */
export const MAX_L_SHIFT = 0.4

// ❌ 함수 설명에 ID와 스펙 문장을 옮겨 적음
/** WEB-06, API-05: shadcn CLI 설치 명령 */
export const toInstallCommand = ...
```

검사: code-reviewer

## CMT-04. TODO는 태스크 ID와 함께

형식: `// TODO(T6): 내용`(계획서 태스크 ID). 맡을 태스크가 없는 TODO는 남기지 않고 보고에 적는다(사용자가 계획서에 태스크를 추가하면 그 ID를 쓴다). `FIXME`, `XXX`, `HACK`은 쓰지 않는다.

```ts
// ✅
// TODO(T6): 결과물 검사 스크립트를 checker 구현으로 연결

// ❌
// TODO: 나중에 고치기
// FIXME 임시
```

검사: code-reviewer (`grep -rnP 'TODO(?!\(T\d+\))|FIXME|XXX|HACK' apps packages`가 0건)

## CMT-05. JSDoc은 목록에 드는 내용을 담을 때만

- 공개 함수·export라는 이유만으로 JSDoc을 달지 않는다([core-package.md](core-package.md) CORE-06).
- CMT-02의 내용을 함수·상수·타입 바로 위에 둘 때 `/** ... */` 한 줄로 쓴다. 출처는 `@see URL`.
- 요약 문장("~를 만든다", "~ 화면")과 `@param`·`@returns` 설명은 쓰지 않는다. 타입 표기 `@param {T}` 등은 `.mjs`에서 타입 검사를 위해서만 쓴다(CORE-10).

```ts
// ✅ 출처
/** @see https://www.w3.org/TR/css-color-4/#color-conversion-code (`lin_sRGB`) */
const toLinear = (channel: number): number => { /* ... */ }

// ❌ 이름과 타입을 다시 적을 뿐
/**
 * hex 색을 OKLCH로 바꾼다.
 * @param hex - hex 문자열
 * @returns OKLCH 색
 */
```

검사: code-reviewer

## CMT-06. 검사 끄기에는 이유

- Biome: `// biome-ignore lint/<그룹>/<규칙>: <이유>`. 규칙 이름과 이유를 모두 적는다. 파일 전체를 끄지 않는다.
- TypeScript: `@ts-ignore`는 쓰지 않는다. `@ts-expect-error <이유>`는 테스트에서 잘못된 입력을 일부러 넣을 때만 쓴다.

```ts
// ✅ (테스트)
// @ts-expect-error INPUT-03: 모르는 도메인 값의 거부 확인
expect(() => normalizeInput({ ...validInput, domain: 'game' })).toThrow()

// ❌
// @ts-ignore
// biome-ignore lint: 귀찮음
```

검사: Biome(이유 없는 suppression은 진단이 난다), code-reviewer (자동화 후보: Biome `suspicious/noTsIgnore`)

## CMT-07. 주석 처리한 코드를 남기지 않는다

쓰지 않는 코드는 지운다. 이력은 git에 있다.

```ts
// ❌
// const legacyRatio = oldContrast(a, b)
```

검사: code-reviewer

## CMT-08. 구역 표시는 긴 파일에만

- JSX: 긴 JSX에서 구역을 나눌 때만 `{/* 대비 리포트 */}`. 구역 주석이 여럿 필요하면 컴포넌트를 나눌 때다([components.md](components.md) COMP-12).
- 파일: 300줄이 넘어 나누기 어려운 파일(결과물 검사 스크립트처럼 한 파일이어야 하는 것)에만 `// ─── 이름 ───` 한 줄. 구분선만 있는 줄(`// ====`)은 쓰지 않는다.

검사: code-reviewer

## CMT-09. `as`·메모이제이션에는 이유 주석

`as` 단언([typescript.md](typescript.md) TS-05)과 `useMemo`·`useCallback`·`memo`([components.md](components.md) COMP-07)는 바로 위 줄에 이유를 적는다. 이유가 없으면 리뷰에서 지운다.

검사: code-reviewer

## CMT-10. 달지 않는 주석

다음은 쓰지 않는다. 리뷰에서 보이면 지우자고 한다.

- **파일 머리 설명**: 파일이 무엇을 하는지 적은 첫 줄. 파일 이름과 export가 말한다. (예외: CMT-02의 6·7·9·10)
- **요약 JSDoc**: 함수·컴포넌트·훅·라우트 위의 "~를 만든다", "`/design-systems/<id>` 결과 화면", "API-04: 조회". 공개 함수도 같다.
- **이름·타입 되풀이**: `/** 레지스트리 URL */ registry: string[]`, `@param {string} hex - hex`.
- **interface·type 필드마다 붙인 설명**. 틀리게 쓰기 쉬운 단위·범위만 예외(CMT-02의 8).
- **구현을 다시 읽어 주는 문장**: 분기 내용, 정렬 순서, "입력 배열을 바꾸지 않는다"처럼 코드와 테스트가 보여 주는 것.
- **가이드 규칙을 지켰다는 표시**: "(SRV-06)", "값을 오류 메시지에 넣지 않는다(SEC-09)"처럼 규칙 문서에 이미 있는 내용. 규칙은 문서에 한 번만 둔다.
- **스펙 ID만 적거나 스펙 문장을 옮겨 적은 주석** (상수 제외, CMT-03).
- **테스트 단계 이름표**: `// 생성`, `// 확인`처럼 다음 줄을 다시 말하는 것. 여러 번 누르는 키 순서처럼 코드만으로는 흐름이 안 보일 때만 단다.
- **주석 처리한 코드** (CMT-07), 태스크 없는 TODO (CMT-04).

검사: code-reviewer

## CMT-11. 말끝은 명사형

주석은 `~함`, `~임`, `~됨`, `~없음`, `~필요`, `~금지` 또는 명사구로 끝낸다. `~한다`, `~이다`, `~합니다`, `~하세요`로 끝내지 않는다. 마침표는 두 문장을 한 줄에 쓸 때 사이에만 둔다.

```ts
// ✅ 연결 풀은 프로세스에 하나만 둠
// ❌ 연결 풀은 프로세스에 하나만 둔다.
```

검사: code-reviewer

## CMT-12. 주석에 코드 경로·파일 이름을 적지 않는다

`packages/...`, `foo.ts`, `docs/deploy.md §2` 같은 경로·파일 이름 대신 무엇인지 말로 쓴다("생성 템플릿", "배포 문서"). 파일을 옮기면 주석만 남아 틀린 안내가 된다. 외부 출처 URL(`@see https://...`)은 예외다.

```ts
// ✅ 생성 템플릿과 같은 구현
// ❌ 생성 템플릿(`packages/core/src/outputs/priceTextTsx.ts`)과 같은 구현이다
```

검사: code-reviewer
