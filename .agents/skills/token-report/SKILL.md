---
name: token-report
description: Claude Code 토큰 사용량 리포트를 만들고 해석한다. "토큰 얼마나 썼어", "비용 리포트", "캐시 적중률", "Opus 많이 썼나" 요청에 쓴다. Triggers - token report, usage, cost, cache hit ratio, model distribution, router.
---

# token-report

세션 기록의 usage를 합산하는 `tools/token-report.mjs`를 돌리고 표를 해석한다. 읽기 전용이다.

## 절차

1. [ ] 기간을 정한다(없으면 7일). `node tools/token-report.mjs --days <N>`을 실행한다. 표로 보기 어려우면 `--json`을 쓴다.
2. [ ] 출력에 "세션 기록 없음"이 있으면 경로(`~/.claude/projects/...`)를 알리고 멈춘다. 숫자를 지어내지 않는다.
3. [ ] 표 구성을 읽는다.
   - `[세션]`, `[모델]`, `[날짜]`: 각각 메시지 수와 input / output / cache 생성 / cache 읽기 토큰
   - `서브에이전트(sidechain)`: 위임 작업의 몫
   - `[라우터 판정]`: `.harness/logs/router.jsonl`의 kind·model 건수(파일이 없으면 "없음")
4. [ ] 모델별 캐시 적중률을 계산해 보여준다: `cache 읽기 / (input + cache 생성 + cache 읽기)`. 낮으면(대략 절반 미만) 긴 세션 중단·반복 재시작 같은 원인을 후보로 적는다. 확정하지 않는다.
5. [ ] 날짜별 표에서 급증한 날을 찾고, 그날의 모델 비중을 JSON 출력으로 확인한다.
6. [ ] 라우터 분포를 읽는다. 작업 종류(kind)와 권장 모델(model) 건수를 비교해, 단순 작업(탐색, 정형 구현, 목록 정리) 종류인데 Opus로 간 비중을 짚는다.
7. [ ] 절감 제안: [orchestration.md](../../../agents/guides/orchestration.md) 배정 기준에 따라 Sonnet이나 Haiku로 갈 수 있었던 작업을 제안한다. 세션 단위로 근거가 되는 세션 ID를 적는다. 기록에 작업 내용이 없으면 "내용 확인 필요"로 둔다.
8. [ ] 요약한다: 총합, 모델별 비중, 캐시 적중률, 제안 2~3개.

## 주의
- 이 도구는 토큰 수만 센다. 금액은 계산하지 않으므로 금액을 말하려면 단가를 출처와 함께 밝힌다.
- 기록이 한 프로젝트 경로 기준이라 다른 프로젝트의 사용량은 포함되지 않는다.
