# E2E 공통 규칙

모든 Playwright 스펙에 적용한다. 도메인 파일과 충돌하면 이 파일이 우선이다. 예외가 필요하면 이 파일을 고치는 커밋을 먼저 낸다.

## 1. 위치와 이름

- 정규 스펙만 둔다: `e2e/<도메인>/<시나리오>.spec.ts`. 실험용·임시 스펙을 저장소에 두지 않는다.
- 공용 헬퍼·픽스처: `e2e/_support/` (`fixtures.ts`, `db.ts`, `a11y.ts`, `selectors.ts`). 도메인 폴더 안에 헬퍼 파일을 만들지 않는다.
- 파일 이름: kebab-case, 사용자 행동 기준. `generate-and-share.spec.ts` (O), `test1.spec.ts`·`generator.spec.ts`(너무 넓음) (X)
- 스펙 파일 하나 = 사용자 흐름 하나. 한 파일에 서로 무관한 흐름을 섞지 않는다.

## 2. 스펙 헤더 (필수)

파일 맨 위에 다룬 스펙 ID를 적는다. 범위 실행(§8)과 커버리지 지도(`agents/sensors/coverage.md`)가 이 줄을 읽는다.

```ts
// covers: WEB-01, WEB-02, DONE-05
```

- 실제로 단언하는 ID만 적는다. "관련 있음" 수준의 ID를 적지 않는다.
- 헤더 형식이 틀리면 `harness:check`가 실패한다.
- 스펙 ID를 적는 주석은 이 헤더뿐이다. 그 밖의 주석은 [comments.md](../../guides/code/comments.md) CMT-02 목록(기대값의 출처, 순서·대기의 이유 등) 안에서만 단다. 헬퍼 파일(`e2e/_support/`)에 머리 설명을 달지 않는다.

## 3. 테스트 이름

- 한국어, `<조건/행동> → <기대 결과>` 형식.
  - O: `test('금융 도메인을 고르면 → 가격 관례 선택지가 보인다', ...)`
  - X: `test('should work', ...)`, `test('가격 관례', ...)`
- `test.describe`는 화면 영역 단위. 중첩은 2단계까지.

## 4. 셀렉터

우선순위대로 쓴다. 위에서 찾을 수 있으면 아래로 내려가지 않는다.

1. `getByRole(role, { name })` — 버튼, 링크, 라디오, 표, 탭, 대화상자
2. `getByLabel(...)` — 폼 입력
3. `getByText(...)` — 사용자에게 보이는 문구 (정확히 일치 `exact: true` 우선)
4. `getByTestId(...)` — 위 방법으로 구분이 안 될 때만. 이름은 kebab-case, 영역-대상 순서(`preview-light`, `palette-brand-500`)

금지:
- CSS 선택자·XPath (`page.locator('.btn-primary')`, `//div[2]`)
- 위치 기반 (`.nth()`, `.first()`, `.last()`) — 목록 검증에서 순서 자체가 단언 대상일 때만 허용하고 주석으로 이유를 적는다
- Tailwind 클래스로 찾기 (`[class*="bg-primary"]`)

반복되는 셀렉터는 `e2e/_support/selectors.ts`에 함수로 모은다. 페이지 객체(Page Object) 클래스는 만들지 않는다. 함수 몇 개로 충분하고, 클래스 계층은 읽기만 어렵게 한다.

## 5. 기다리기

- 웹 우선 단언(`await expect(locator).toBeVisible()`, `toHaveText`, `toHaveURL`)으로 기다린다. 자동 재시도가 기다림을 대신한다.
- 네트워크 결과가 필요한 경우에만 `page.waitForResponse(predicate)`를 동작과 **함께** 건다(`Promise.all` 또는 동작 전에 등록).
- 금지: `page.waitForTimeout`, `waitForLoadState('networkidle')`, 임의 `setTimeout`, 반복문 폴링.
- 타임아웃을 늘려 해결하지 않는다. 느린 이유를 찾는다(`e2e-heal` 분류 "환경/성능").

## 6. 단언

- 사용자 눈에 보이는 결과를 단언한다(문구, 역할, 상태, URL, 클립보드 내용).
- **기대값의 출처**는 셋 중 하나다. 화면 출력을 복사해 기대값으로 쓰지 않는다(그러면 버그도 정답이 된다).
  1. 기획 문서의 표·문구 (예: `WEB-05`의 요약 문구 형식)
  2. `@dsg/core`의 순수 함수 결과 (예: 같은 입력으로 `generate()`를 테스트 안에서 호출해 토큰 수·검사 쌍 수를 얻음)
  3. API 응답 (화면과 API가 같은 내용인지 비교할 때)
- 한 테스트의 단언은 그 테스트 이름이 약속한 결과에 집중한다. 지나가는 김에 다른 것을 단언하지 않는다.
- 스냅샷(스크린샷 비교)은 pass/fail 판정에 쓰지 않는다. 375px 화면 기록처럼 **첨부용**으로만 찍는다(`testInfo.attach`).
- 소프트 단언(`expect.soft`)은 표의 여러 행처럼 같은 종류를 한꺼번에 볼 때만 쓴다.

## 7. 금지 사항

| 금지 | 이유 / 대신 |
|---|---|
| `test.only` | 커밋 전 `harness:check`가 막는다 |
| 이유 없는 `test.skip`, `test.fixme` | 반드시 태스크 ID와 함께([CMT-04](../../guides/code/comments.md)): `test.fixme(true, 'T8 미리보기 다크 전환 지연')` |
| 테스트 안의 `if`/`try-catch`/반복문 분기 | 결과가 실행마다 달라진다. 경우마다 테스트를 나눈다 |
| 다른 테스트의 결과·순서에 의존 | 모든 테스트는 단독 실행 가능해야 한다(`--grep`으로 하나만 돌려도 통과) |
| 하드코딩된 주소·포트 | `baseURL`과 상대 경로만 쓴다 |
| 실제 외부 서비스 호출 | `e2e-data.md` §4 네트워크 차단 |
| 공유 상태(전역 변수, 파일) | 워커 간 병렬 실행이 기본이다 |
| 콘솔 오류 무시 | `e2e/_support/fixtures.ts`의 `page` 픽스처가 `console.error`와 페이지 오류를 모아 테스트 끝에 실패 처리한다. 의도된 오류는 테스트에서 명시적으로 허용 목록에 넣는다 |

## 8. 실행 단위

| 명령 | 언제 | 내용 |
|---|---|---|
| `yarn e2e:file <path>` | 스펙 작성 중 | 파일 하나 |
| `yarn e2e:burn-in <path...>` | 새로 쓰거나 고친 스펙, 태스크 마지막 커밋 전 | 반복 실행으로 불안정성 확인 (§9) |
| `yarn test:e2e:scope` | 작업 단위 검증 | 바뀐 파일 → 관련 스펙 ID → `covers:`가 그 ID를 가진 스펙만 실행 |
| `yarn e2e` | 사용자가 명시할 때, CI | 전체 |

범위 실행의 연결 규칙: 바뀐 파일 경로 → `agents/sensors/coverage.md`의 "경로 → 스펙 ID" 표 → 스펙 헤더 `covers:`. 표에 없는 경로가 바뀌면 범위 실행은 경고를 내고 전체 실행을 권한다. 그때 고른 스펙이 0개면 종료 코드 1로 끝난다([coverage.md](../coverage.md) §1).

## 9. burn-in

- 새로 쓰거나 고친 스펙: `--repeat-each=2 --workers=1`로 한 번, `--repeat-each=2`(병렬)로 한 번. 모두 통과해야 한다.
- `e2e/_support/`(공용 헬퍼)를 고쳤거나 `e2e-heal`로 고친 스펙: 위를 **3회** 반복.
- 재시도(`retries`)는 로컬·CI 모두 0이다. 재시도로 불안정성을 숨기지 않는다. 불안정하면 `e2e-heal`로 원인을 고친다.

## 10. 실패 기록

- `trace: 'retain-on-failure'`, `screenshot: 'only-on-failure'`, `video: 'off'`.
- 실패 보고에는 스펙 경로, 테스트 이름, 실패 단언, trace 경로를 적는다. "가끔 실패"라고만 쓰지 않는다.

## 11. 브라우저와 화면 크기

| 프로젝트 이름 | 설정 | 대상 |
|---|---|---|
| `desktop` | Chromium, 1280×800 | 모든 스펙 |
| `mobile` | Chromium, 375×812, `isMobile` | `e2e/a11y/`의 반응형 스펙과, 헤더에 `@mobile` 태그가 있는 스펙 |

다른 브라우저 엔진은 v0.1 범위 밖이다.

## 12. 완료 기준 (스펙 하나를 "완료"라고 말하려면)

- [ ] 헤더 `covers:`가 실제 단언과 일치
- [ ] Biome 통과, `harness:check`의 E2E 정적 검사 통과(금지 API·`test.only`·헤더 형식)
- [ ] 파일 단독 1회 통과
- [ ] burn-in 통과(§9)
- [ ] 기대값 출처가 §6의 셋 중 하나이고, 화면 출력을 복사한 값이 없음
- [ ] 자기가 만든 데이터만 다룸(`e2e-data.md`)
