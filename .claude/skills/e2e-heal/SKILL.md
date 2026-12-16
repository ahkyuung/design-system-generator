---
name: e2e-heal
description: 실패하는 Playwright E2E 스펙을 재현·분류·수정한다. "E2E 깨졌어", "스펙 고쳐 줘", "flaky 테스트", "셀렉터가 안 맞아" 요청에 쓴다. Triggers - playwright failing, e2e heal, fix spec, flaky, trace, selector drift, burn-in.
---

# e2e-heal

실패한 스펙 하나(또는 같은 원인의 묶음)를 고친다. 실행은 `e2e-healer` 서브에이전트에 위임한다(모델 opus). 규칙 정본은 [e2e-common.md](../../../agents/sensors/test-authoring/e2e-common.md)와 [e2e-data.md](../../../agents/sensors/test-authoring/e2e-data.md)다.

## 절대 하지 않는 것

- 단언을 약하게 만들기(기대값 삭제·완화, `toBeVisible`로 대체, 정규식으로 느슨하게)
- `waitForTimeout`, `networkidle`, 타임아웃 늘리기, `retries` 올리기
- `test.skip`/`test.fixme`로 덮기(태스크 ID 없이), `test.only`
- 화면 출력을 복사해 기대값으로 쓰기
- 앱 코드 수정(제품 버그로 분류되면 멈추고 보고한다)

## 절차

1. [ ] 실패 스펙 경로와 테스트 이름을 확인한다. 도메인 파일 `agents/sensors/test-authoring/e2e-<도메인>.md`와 기획 문서 E2E 절을 읽는다.
2. [ ] 재현: `yarn e2e:file <path>`. 실패 단언, 오류 메시지, trace 경로(`test-results/**/trace.zip`)를 기록한다. 재현이 안 되면 3번의 "flake"로 분류하되 burn-in으로 확인한다.
3. [ ] trace와 스크린샷을 읽고 원인을 하나로 분류한다.

   | 분류 | 징후 | 처리 |
   |---|---|---|
   | 제품 버그 | 기획 문서의 기대와 화면/API가 다르다 | **스펙을 고치지 않고 멈춘다.** 스펙 ID, 기대, 실제, trace를 보고한다 |
   | 셀렉터 변경 | 문구·역할·레이블이 바뀌었고 기획과는 일치한다 | e2e-common §4 우선순위로 셀렉터를 고친다 |
   | 데이터 | 시드·고유 이름·로컬 DB 문제, 다른 테스트 데이터 의존 | e2e-data.md대로 자기 데이터를 만들게 고친다 |
   | flake/환경 | 실행마다 결과가 다르다, 기다림 부족 | 웹 우선 단언·`waitForResponse`로 고친다. 느린 이유를 찾는다 |

4. [ ] 분류 근거(trace의 어느 지점인지)를 한 줄로 적는다. 근거 없이 고치지 않는다.
5. [ ] 패치한다. 바꾼 단언이 있으면 기대값 출처가 e2e-common §6의 셋 중 하나인지 확인한다.
6. [ ] `yarn e2e:file <path>`로 1회 통과를 확인한다.
7. [ ] burn-in 3회: `yarn e2e:burn-in <path>`를 e2e-common §9의 3회 기준으로 돈다. 하나라도 실패하면 3번부터 다시 한다.
8. [ ] `yarn lint`와 `yarn e2e:lint`(헤더 `covers:` 포함)를 통과시킨다.
9. [ ] 커밋하지 않는다. 결과를 오케스트레이터에 보고한다.

## 보고

첫 줄에 모델 ID. 이어서 분류, 근거, 바꾼 파일, 단언 변경 여부(있으면 이유), 실행한 명령과 출력 요약, burn-in 결과.
