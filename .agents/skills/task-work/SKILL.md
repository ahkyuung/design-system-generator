---
name: task-work
description: 계획서(agents/guides/domain/_plan-v0.1.md)의 태스크 하나를 처음부터 마지막 커밋까지 진행한다. "T2 진행해 줘", "다음 태스크 시작", "T1 태스크 작업해" 같은 요청에 쓴다. Triggers - task work, plan task, task T1..Tn, start next task, implement task.
---

# task-work

계획 태스크 하나를 [workflow.md](../../../agents/guides/workflow.md) 순서대로 끝내고 커밋한 뒤 멈춘다. 오케스트레이터(Opus 세션)가 실행한다.

## 규칙

- **한 번에 태스크 하나.** 마지막 커밋을 하면 멈추고 보고한다. main 병합과 다음 태스크는 사용자가 지시할 때만 한다.
- `👤` 단계(사람이 하는 일)는 그 앞까지 준비하고, 준비한 것과 사람이 할 일을 적은 뒤 멈춘다.
- 스펙과 태스크가 어긋나면 구현하지 않고 질문한다. 질문은 모아서 한 번에 한다.
- 금지 사항은 [safety.md](../../../agents/guides/safety.md)를 따른다. main 직접 커밋, 게이트 우회, 원격 DB 쓰기를 하지 않는다.

## 절차

1. [ ] 계획서 [`_plan-v0.1.md`](../../../agents/guides/domain/_plan-v0.1.md)에서 해당 태스크 절을 읽는다. 태스크 ID가 없으면 "진행 상황"의 첫 미완료 태스크를 제안하고 사용자에게 확인한다. 의존 순서상 앞 태스크가 안 끝났으면 멈추고 묻는다.
2. [ ] 관련 스펙 ID를 찾아 `agents/guides/domain/`의 해당 절을 읽는다([domain/README.md](../../../agents/guides/domain/README.md)). 태스크와 어긋나면 멈추고 질문한다.
3. [ ] 브랜치를 만든다: `<종류>/t<번호>-<짧은-설명>` ([delivery.md](../../../agents/sensors/environment/delivery.md) §1). main이면 반드시 새로 딴다.
4. [ ] `.harness/progress.json`을 만든다(형식은 workflow.md §3). 태스크 ID와 제목, 스펙 ID, 브랜치, 완료 조건 체크리스트, 다음 단계. 커밋하지 않는다.
5. [ ] 완료 조건을 "무엇이 참이면 끝인가" 목록으로 정리한다. 태스크 절에 있으면 그대로 쓴다.
6. [ ] 테스트 계획: 완료 조건마다 단위/통합/E2E 중 무엇으로 확인할지 적는다([test-authoring/README.md](../../../agents/sensors/test-authoring/README.md)). 가능하면 테스트를 먼저 쓰고 실패를 확인한다.
7. [ ] 위임: [orchestration.md](../../../agents/guides/orchestration.md)의 4가지 기준으로 모델을 정하고, 위임할 때 `model`을 반드시 적는다. 지시문에 목표, 읽을 문서, 바꿀 파일 범위, 완료 조건, 검증 명령, 보고 형식을 넣는다. 위임은 이 태스크 안에서만 한다.
8. [ ] 서브에이전트 보고의 첫 줄(실제 모델 ID)을 배정과 대조한다. 다르면 보고에 적는다.
9. [ ] 새 의존성이 필요하면 [dependencies.md](../../../agents/sensors/environment/dependencies.md) 절차를 따른다(승인 창). 우회하지 않는다.
10. [ ] 검증: [checks.md](../../../agents/sensors/checks.md) 사다리 ①을 돌리고 실제 출력을 확인한다. E2E를 건드렸으면 ②③도 돈다. 실패하면 고친 뒤 처음부터 다시 돈다. E2E 실패는 `e2e-heal` 스킬로 넘긴다.
11. [ ] 커밋: 검증 통과 후에만, 검증된 묶음마다. Conventional Commits, 한국어, 꼬리말 `Refs: T<번호>`. 계획서에 정해진 커밋 메시지는 마지막 커밋에 쓴다. AI 저자 표시를 넣지 않는다. 서브에이전트는 커밋하지 않는다.
12. [ ] 완료 조건 하나를 끝낼 때마다 progress.json의 체크리스트를 갱신한다.
13. [ ] 계획서 체크: 마지막 커밋에 태스크 절의 완료 조건과 "진행 상황" 체크박스 체크를 함께 넣는다.
14. [ ] progress.json을 지운다.
15. [ ] 멈추고 보고한다(workflow.md §4). main에 병합하지 않는다.
