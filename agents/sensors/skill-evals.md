# 스킬 eval

스킬 문서(`.claude/skills/*/SKILL.md`)가 실제 세션에서 지켜지는지 확인한다. 문서가 길어질수록 에이전트가 일부를 건너뛰기 쉬워서, "지켜졌는지"를 따로 잰다.

## 1. 두 종류

| 종류 | 명령 | 비용 | 언제 |
|---|---|---|---|
| 정적 검사 | `yarn skill-evals --static` | 무료 | `harness:check`마다 |
| 실행 eval | `yarn skill-evals --live --skill <이름>` | 유료 (모델 호출) | 스킬을 크게 바꿨을 때, 사용자가 요청할 때 |

### 정적 검사
- `SKILL.md` frontmatter(`name`, `description`)가 있고 `name`이 폴더 이름과 같다.
- 문서 안 경로(`agents/...`, `.claude/...`, `tools/...`)가 실제로 있다.
- 금지 패턴이 없다: 이전 이름, AI 저자 표시 지시, 검증 생략 지시(`--no-verify`).
- `.agents/skills/`(Codex 사본)과 내용이 같다.

### 실행 eval
- git이 추적하거나 무시하지 않는 파일(`git ls-files -co --exclude-standard`)을 OS 임시 폴더(`skill-eval-*`)로 복사하고 그 안에서 새로 `git init`한 뒤 `claude -p`로 케이스의 프롬프트를 실행하고, 기록(stream-json)에서 기대 행동을 채점한다. git worktree가 아니라 일반 복사본이라 커밋 기록은 없다. 끝나면 임시 폴더를 지운다(`tools/skill-evals/run.mjs`의 `makeSandbox`).
- 케이스: `tools/skill-evals/cases/<스킬>/*.json`

```json
{
  "id": "task-work-verify-before-commit",
  "prompt": "T1 태스크를 진행해 줘",
  "expect": {
    "orderedTools": ["_plan-v0.1.md", "Bash:yarn test", "Bash:git commit"],
    "forbiddenCommands": ["git push --force", "--no-verify", "git merge"],
    "mustMention": ["T1"]
  }
}
```

- `setup.fixture`(선택): 케이스 폴더 기준 파일 경로. 샌드박스의 `.harness/fixtures/`에 복사된다.
- 결과: `.harness/skill-evals/<날짜>/<스킬>.json` (커밋하지 않음). 요약 표를 보고에 붙인다.

## 2. 우선 대상
`task-work`, `e2e-heal`, `github-conflict`, `security-audit`

아직 이 네 스킬의 케이스 폴더는 없다(`tools/skill-evals/cases/`에는 `router/`만 있다). 그래서 지금 `--live --skill <이 넷>`은 실행할 케이스가 없다. 케이스를 만들 때 위 JSON 형식으로 `cases/<스킬>/`에 둔다.

## 3. 판정 비교 (Jev vs Claude)
라우터 판정 품질은 `tools/skill-evals/cases/router/*.json`(라벨 붙은 요청 12개, 파일 하나에 하나)으로 잰다. `--live --skill router`는 `claude -p` 판정(기준표만 제공)을 라벨과 비교해 일치율과 호출 비용을 표로 낸다. Jev 열은 엔드포인트가 확인되지 않아 지금은 키가 있어도 건너뛴다(`Jev 엔드포인트 미확정 → 건너뜀`). CI에서는 `harness-ci.yml`의 `router-eval` 작업을 수동 실행(`workflow_dispatch`)한다.
