@AGENTS.md

## Claude Code 전용

- 훅: `.claude/jev/` — 요청마다 작업 종류와 모델·effort 권고를 주입한다. 기본은 판단 기준표만 주입하고 판단은 세션 모델이 한다(외부 호출 없음). `JEV_API_KEY`가 있고 `JEV_SEND_PROMPT=1`일 때만 요청 원문 앞 4000자를 비밀 값을 가린 뒤 외부 판정 API(`api.typesafe.ai`, 엔드포인트 미확인)로 보낸다([.claude/jev/README.md](.claude/jev/README.md) "무엇이 어디로 나가는가"). 훅이 실패해도 작업은 막히지 않는다(의존성 게이트는 예외: 오류·시간 초과면 승인 창을 띄운다).
- 스킬: `.claude/skills/`, 서브에이전트: `.claude/agents/`. Codex용 사본(`.agents/`, `.codex/`)은 `yarn sync:agents`로 만들며 직접 고치지 않는다.
- 위임할 때 `model`을 반드시 적는다. 기준은 [orchestration.md](agents/guides/orchestration.md).
