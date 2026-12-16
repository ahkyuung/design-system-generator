---
name: github-conflict
description: 원격 저장소와 PR이 있을 때 PR 브랜치의 병합 충돌을 해결한다. "PR 충돌 났어", "main이랑 충돌", "conflict 풀어 줘" 요청에 쓴다. Triggers - merge conflict, PR conflict, resolve conflicts, merge main into branch.
---

# github-conflict

PR 브랜치에 main을 **병합**해 충돌을 풀고, 양쪽 의도를 보존한다. [safety.md](../../../agents/guides/safety.md)의 git 규칙 안에서만 동작한다.

**전제: 원격 저장소(`origin`)와 PR이 있을 때만 쓴다.** 원격이 없는 지금은 태스크 브랜치를 main에 `--ff-only`로만 병합하므로([delivery.md](../../../agents/sensors/environment/delivery.md) §1) 이 스킬이 필요 없다. `git remote`가 비어 있으면 멈추고 보고한다.

## 하지 않는 것
- `rebase`로 이미 push한 커밋 바꾸기, `push --force`(`--force-with-lease` 포함), `reset --hard`
- 충돌을 한쪽 전체로 덮어쓰기(`-X ours/theirs`, `checkout --ours/--theirs`를 파일 전체에 적용)
- 검증 건너뛰기

## 절차

1. [ ] 현재 브랜치가 PR 브랜치인지 확인한다(`git branch --show-current`). main이면 멈춘다. 작업 트리가 깨끗한지 확인한다.
2. [ ] `git fetch origin`
3. [ ] `git merge origin/main`. 충돌이 없으면 4~7을 건너뛰고 8로 간다.
4. [ ] `git status`로 충돌 파일 목록을 만든다.
5. [ ] 파일마다, 충돌 구간을 읽고 양쪽 의도를 파악한다.
   - `git log origin/main -- <파일>`과 PR의 변경(`git diff origin/main...HEAD -- <파일>`)을 본다.
   - 관련 태스크·스펙 ID가 있으면 기획 문서와 맞는 쪽을 기준으로 삼는다.
   - 양쪽 기능을 모두 살리는 형태로 합친다. 합칠 수 없으면 그 파일에서 멈추고 질문한다.
   - 생성물·잠금 파일(`yarn.lock`)은 손으로 합치지 말고 원본을 정리한 뒤 도구로 다시 만든다(의존성 게이트를 거친다).
6. [ ] 충돌 표시(`<<<<<<<`, `=======`, `>>>>>>>`)가 남지 않았는지 `grep`으로 확인한다.
7. [ ] 해결한 파일을 `git add`한다.
8. [ ] 검증 ①: `yarn lint && yarn typecheck && yarn test` ([checks.md](../../../agents/sensors/checks.md)). 하네스 파일이 걸렸으면 `yarn harness:check`도 돈다. 실패하면 원인이 병합인지 확인해 고치고 다시 돈다.
9. [ ] 병합 커밋: 메시지 `chore: main 병합 충돌 해결`. AI 저자 표시를 넣지 않는다.
10. [ ] 일반 `git push`만 한다(사용자가 push를 허락한 세션에서). 거절되면 force하지 말고 보고한다.

## 보고

충돌 파일마다 한 줄씩.

| 파일 | main 쪽 의도 | PR 쪽 의도 | 결정과 이유 |
|---|---|---|---|

그리고 검증 명령과 출력 요약, 병합 커밋 해시. 확신이 낮은 결정은 따로 표시해 사람의 확인을 요청한다.
