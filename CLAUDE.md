@AGENTS.md

## Claude Code 전용

- 훅: `.claude/jev/` — 요청마다 작업 종류와 모델·effort 권고를 주입한다. `JEV_API_KEY`가 없으면 판단 기준표만 주입하고 판단은 세션 모델이 한다. 훅이 실패해도 작업은 막히지 않는다(의존성 게이트는 예외: 승인 창을 띄운다).
- 스킬: `.claude/skills/`, 서브에이전트: `.claude/agents/`. Codex용 사본(`.agents/`, `.codex/`)은 `yarn sync:agents`로 만들며 직접 고치지 않는다.
- 위임할 때 `model`을 반드시 적는다. 기준은 [orchestration.md](agents/guides/orchestration.md).
