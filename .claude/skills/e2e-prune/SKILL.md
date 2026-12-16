---
name: e2e-prune
description: 중복되거나 필요 없어진 E2E 스펙을 찾아 삭제 목록을 제안한다. "E2E 정리해 줘", "죽은 스펙 찾기", "중복 테스트" 요청에 쓴다. Triggers - e2e prune, redundant spec, obsolete test, covers header, dead spec.
---

# e2e-prune

스펙을 **찾고 제안**한다. 사용자가 OK하기 전에는 아무것도 지우지 않는다.

## 절차

1. [ ] `grep -r "covers:" e2e/`로 스펙별 `covers:` 헤더를 모은다. 헤더가 없거나 형식이 틀린 스펙은 별도 목록에 둔다.
2. [ ] `agents/guides/domain/*.md`의 E2E 시나리오 ID와 스펙 ID를 모은다([domain/README.md](../../../agents/guides/domain/README.md)).
3. [ ] 다음 네 가지를 각각 찾는다. 후보마다 근거(파일:줄, 스펙 ID)를 적는다.
   - [ ] **없는 ID**: `covers:`에 적힌 ID가 기획 문서에 없다(삭제·개명된 요구)
   - [ ] **없어진 기능**: 스펙이 쓰는 라우트·문구·역할이 앱 코드에 더는 없다(`grep`으로 확인)
   - [ ] **중복 커버리지**: 같은 ID를 같은 단언으로 확인하는 스펙이 둘 이상이다. 어느 쪽이 더 구체적인지 비교한다
   - [ ] **죽은 스펙**: 항상 `skip`/`fixme`인데 연결된 태스크가 계획서에서 이미 체크됐다, 단언이 없다
4. [ ] 단위·통합 테스트가 이미 확인하는 계산 검증을 E2E가 반복하는지 본다([test-authoring/README.md](../../../agents/sensors/test-authoring/README.md) "단위 테스트와의 경계").
5. [ ] 삭제하면 어떤 스펙 ID가 E2E 없이 남는지 [coverage.md](../../../agents/sensors/coverage.md)로 확인한다. 비는 ID가 있으면 삭제 대신 병합을 제안한다.
6. [ ] 아래 표로 제안한다. 이 단계에서 멈춘다.

   | 스펙 파일 | 분류 | 근거 | 삭제 후 빠지는 ID | 제안(삭제/병합/유지) |
   |---|---|---|---|---|

7. [ ] 사용자가 OK한 항목만 삭제하거나 병합한다. 삭제 뒤 `yarn e2e:lint`를 돌린다. 커밋은 오케스트레이터가 한다.

## 하지 않는 것
- 사용자 OK 없이 파일 삭제
- 커버리지가 비는 삭제 제안을 "중복"이라 부르기
- 통과하는 스펙을 느리다는 이유만으로 제안하기
