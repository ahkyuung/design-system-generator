# @dsg/core와 @dsg/checker (CORE)

생성 로직 패키지 `@dsg/core`와 검사 스크립트 `@dsg/checker`를 쓰는 방법. 무엇을 계산하는지는 도메인 문서(`input`, `palette`, `tokens`, `contrast`, `outputs`, `checker`)가 정하고, 이 파일은 **어떻게** 쓰는지만 정한다.
가장 중요한 원칙은 결정성([domain/README.md](../domain/README.md#원칙-p) `P-01`)이다.

## CORE-01. 순수 함수만

`@dsg/core`의 공개 함수는 같은 인자에 같은 값을 돌려주고, 바깥을 바꾸지 않는다.
- 인자를 바꾸지 않는다. 새 객체를 만들어 돌려준다(`CON-06`). 바꾸지 않을 배열·객체 인자는 `readonly T[]`, `Readonly<T>`로 받는다.
- 모듈 최상위에 바뀌는 상태(`let` 캐시, 카운터)를 두지 않는다.
- `console`로 출력하지 않는다.

```ts
// ✅
export const adjustToken = (tokens: Readonly<ITokenSet>, mode: TMode, name: TTokenName, color: IOklch): ITokenSet => ({
  ...tokens,
  [mode]: { ...tokens[mode], [name]: color },
})

// ❌ 인자를 직접 바꾼다
tokens[mode][name] = color
```

검사: code-reviewer, 단위 테스트(입력 객체를 `Object.freeze`해서 넘긴다)

## CORE-02. 결정성: 시각·난수·환경 값 금지

생성 경로에서 다음을 쓰지 않는다: `Date.now()`, `new Date()`, `Math.random()`, `crypto.randomUUID()`, `process.env`, `performance.now()`.
로케일에 따라 결과가 바뀌는 API도 쓰지 않는다: `toLocaleString()`, `localeCompare()`, 로케일을 지정하지 않은 `Intl.*`.

```ts
// ✅ 코드 포인트 비교 — 어느 환경에서나 같은 순서
const byPath = (a: IGeneratedFile, b: IGeneratedFile) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0)

// ❌ 실행 환경의 로케일·ICU 버전에 따라 순서가 달라질 수 있다
files.sort((a, b) => a.path.localeCompare(b.path))
// ❌ 결과물에 시각이 들어간다
const header = `/* generated at ${new Date().toISOString()} */`
```

비교 함수 하나는 삼항 두 단계를 허용한다(정렬 비교의 관용구). 그 밖의 중첩 삼항은 COMP-06을 따른다.

검사: code-reviewer (`grep -rnE "Date\.now|new Date|Math\.random|randomUUID|localeCompare|toLocaleString|process\.env" packages/core/src`가 0건), 같은 입력 두 번 생성 비교 테스트(`OUT-01`)

## CORE-03. 의존성과 import

- 외부 런타임 의존성은 `zod` 하나다(`INPUT` 스키마가 core에 있으므로). 그 밖의 의존성은 [dependencies.md](../../sensors/environment/dependencies.md) 절차를 거친다.
- React, Next.js, DB, `node:*` 모듈, DOM 전역(`window`, `document`), `fetch`를 쓰지 않는다([structure.md](../structure.md) §2).
- 환경마다 다른 기능(해시)은 매개변수로 받는다(`API-02`). 구현은 호출하는 쪽이 넘긴다([server.md](server.md) SRV-10).

```ts
// ✅
export const createDesignSystemId = async (input: INormalizedInput, hash: THashFunction): Promise<string> => { /* ... */ }

// ❌
import { createHash } from 'node:crypto'
```

검사: tsc(core의 tsconfig에서 `lib`에 DOM을, `types`에 node를 넣지 않으면 컴파일 오류로 잡힌다), code-reviewer

## CORE-04. 출력 순서는 상수가 정한다

결과물·리포트의 순서는 상수 배열이 정한다(`CONTRAST_PAIRS` 순서 → mode 순서, 토큰 표 순서, 파일 `path` 오름차순). 입력 객체의 키 순서나 `Object.keys`가 만든 순서에 기대지 않는다.

```ts
// ✅
const lines = CORE_TOKEN_NAMES.map(name => `  --${name}: ${formatOklch(tokens.light[name])};`)
// ❌ 토큰 객체를 만든 순서가 바뀌면 파일 내용이 바뀐다
const lines = Object.entries(tokens.light).map(([name, color]) => `  --${name}: ${formatOklch(color)};`)
```

검사: code-reviewer, 스냅샷 테스트

## CORE-05. 숫자: 계산은 그대로, 반올림은 출력할 때 한 번

- 계산 중에는 반올림하지 않는다. 색을 결과물 값으로 맞추는 곳은 `PAL-01` "결과물 값으로 맞추기"가 정한 세 곳(팔레트 단계, 입력 색, 보정 후보)뿐이고 `quantizeOklch`·`quantizeOklchInSrgbGamut`만 쓴다.
- 형식마다 형식 함수를 하나만 둔다: OKLCH는 `formatOklch`(`quantizeOklch`와 같은 규칙), 대비비는 `roundRatio`(소수 둘째 자리까지, 셋째 자리부터 버림, `CON-05`). 다른 곳에서 `toFixed`를 직접 부르지 않는다.
- 형식 함수는 `-0`과 `-0.0`이 나오지 않게 정리한다. 채도가 0이면 색상각을 `0`으로 쓴다(`PAL-01`).
- 스펙의 숫자는 이름 있는 상수로 두고 바로 위에 스펙 ID를 한 줄로 적는다([comments.md](comments.md) CMT-03).

```ts
// ✅
/** PAL-05 */
export const ACHROMATIC_CHROMA_THRESHOLD = 0.02
/** CON-03 */
export const ADJUST_L_STEP = 0.01

// ❌ 계산 중 반올림, 매직 넘버
const l = Number((color.l - 0.01).toFixed(3))
```

검사: code-reviewer, 단위 테스트(`formatOklch` 경계값: 0, 음수에 가까운 값, 채도 0)

## CORE-06. 공식·수치에는 출처, 공개 함수 JSDoc은 의무가 아니다

- 공개 함수라고 JSDoc을 달지 않는다. 이름·타입·테스트 이름이 쓰임을 말한다([comments.md](comments.md) CMT-05, CMT-10).
- 외부 공식·행렬·상수를 옮긴 곳에는 출처 URL을 `@see` 한 줄로 남긴다. 같은 파일의 같은 출처는 한 번만 적는다.
- 계산이 정의와 다른 길을 갈 때(예: 감마 단계를 건너뜀)는 그 이유를 한 줄 적는다(CMT-02의 1).

```ts
// ✅ 출처
/** @see https://bottosson.github.io/posts/oklab/ (`linear_srgb_to_oklab`) */
export const linearSrgbToOklab = (rgb: Readonly<IRgb>): IOklab => { /* ... */ }

// ❌ 요약과 스펙 ID만 있는 JSDoc
/** 두 색의 WCAG 2.x 대비비를 계산한다 (CON-01). */
export const getContrastRatio = (foreground: IOklch, background: IOklch): number => { /* ... */ }
```

검사: code-reviewer

## CORE-07. 오류는 숨기지 않는다

- 입력 검증 실패는 zod 오류를 그대로 던진다(`OUT-01`). 메시지 가공은 호출하는 쪽이 한다.
- `try/catch`로 오류를 삼키고 기본값을 돌려주지 않는다.
- 대비 미달처럼 스펙이 "결과로 남긴다"고 한 것은 던지지 않고 리포트에 남긴다(`CON-04`, `P-03`).

검사: code-reviewer

## CORE-08. 공개 API는 `src/index.ts` 하나

밖에서 쓰는 이름은 `src/index.ts`에 하나씩 적는다([files.md](files.md) FILE-08). 공개 이름을 바꾸거나 지우면 `apps/web`의 타입 검사로 영향을 확인한다.

검사: tsc, code-reviewer

## CORE-09. 결과물 문자열

- 파일 내용은 줄 배열을 `'\n'`으로 합치고 끝에 줄바꿈 하나를 붙인다(LF, `OUT-01`). 들여쓴 템플릿 리터럴로 여러 줄을 만들지 않는다(소스 들여쓰기가 결과물에 섞인다).
- 결과물 코드(`status-badge.tsx` 등)는 대상 프로젝트 관례를 따른다. 이 가이드의 규칙을 결과물에 적용하지 않는다(`OUT-01`).

검사: 스냅샷 테스트, code-reviewer

## CORE-10. @dsg/checker

- 단일 `.mjs` 파일, Node 내장 모듈만(`CHK-07`). import는 `node:` 접두사를 쓴다.
- 타입은 JSDoc으로 적고 파일 첫 줄에 `// @ts-check`를 둔다.
- `// @ts-check`와 JSDoc **타입 표기**(`@typedef`, `@property {T}`, `@param {T}`, `@returns {T}`, `@type`)는 타입 문법이라 주석 범위 규칙([comments.md](comments.md))의 예외다. 주석 비율을 잴 때도 뺀다. 태그 뒤 설명과 타입 없는 설명 문장은 CMT 규칙을 따른다(단위·전제만 짧게).
- 사용자 프로젝트에 그대로 나가는 파일이라 머리의 사용 안내 두 줄(무엇을 검사하는지, `--help`)은 둔다(CMT-02의 10). 결과물을 받는 사람에게 뜻이 없는 스펙 ID 설명은 늘리지 않는다.
- 위반 목록에 찍는 파일 경로는 `/` 구분자로 통일한다. 실행 OS에 따라 출력(`CHK-05`)이 달라지지 않게 하려는 것이다.
- 이 파일은 결과물에 바이트 단위로 그대로 들어간다(`checker.md` 첫 문단). 생성 시점에 내용을 바꾸는 치환을 넣지 않는다.

검사: Biome `style/useNodejsImportProtocol`(error), checker fixture 테스트(`DONE-03`)
