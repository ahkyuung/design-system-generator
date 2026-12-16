# 브랜치·커밋·병합·배포

## 1. 브랜치

- `main`은 보호 브랜치다. 직접 커밋하지 않는다.
- 태스크 하나 = 브랜치 하나: `<종류>/t<번호>-<짧은-설명>` (예: `chore/t1-monorepo`, `feat/t2-core-input-palette`, `docs/t10-readme`). 계획서에 없는 작업은 `<종류>/<짧은-설명>` (예: `fix/report-order`, `refactor/split-outputs`).
- 브랜치는 main에서 딴다. 태스크가 끝나면 멈추고 보고한다([workflow.md](../../guides/workflow.md) §1).
- **main 병합은 사용자가 지시할 때만** 한다. 에이전트는 `git merge --ff-only <브랜치>`로 하고, fast-forward가 안 되면 멈추고 보고한다. 사용자가 직접 병합해도 된다.
- `refactor/` 브랜치에서는 세션 시작 훅이 [리팩터링 지침](../../guides/refactoring/README.md)을 주입한다.

## 2. 커밋

형식: Conventional Commits, 설명은 한국어.

```
<type>(<scope>): <무엇을 했는지 한 줄>

<왜 — 필요할 때만, 72자 줄바꿈>

Refs: T<번호>
```

- `type`: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `perf`, `ci`
- `scope`: `core`, `checker`, `web`, `api`, `e2e`, `harness`, `deps` 중 하나 (여럿이면 생략)
- 계획 태스크에 커밋 메시지가 정해져 있으면 태스크의 마지막(대표) 커밋에 그대로 쓴다. 계획서에 없는 작업은 `Refs:` 줄을 뺀다.
- 커밋이 작업 기록이다. 다른 문서가 "커밋 본문에 적는다"고 한 것(의사결정 맥락, 전·후 측정값, 의존성 판단)은 본문의 "왜"에 쓴다. 검증 출력·스크린샷은 커밋이 아니라 보고에 붙인다.
- **저자는 사용자 본인(git 설정 그대로).** `Co-Authored-By` AI 줄, "Generated with …", 로봇 이모지 표시를 넣지 않는다. `.githooks/commit-msg`가 막는다.
- 커밋 전 검증은 [checks.md](../checks.md) ①. 검증 없이 커밋하지 않는다.

## 3. PR (원격 저장소가 생기면, 선택)

- 지금은 원격 저장소가 없고 PR 단계도 없다. 원격이 생기면 태스크 브랜치를 PR로 올릴 수 있다.
- 그때는 템플릿(`.github/pull_request_template.md`)을 채운다. AI 생성 표시 문구는 넣지 않고, AI 관여 범위는 "AI 활용 내역" 칸에 사실대로 적는다. 병합 규칙은 §1과 같다.

## 4. 배포 (Vercel)

| 환경 | 트리거 | 비고 |
|---|---|---|
| Preview | 원격 브랜치 push·PR마다 자동 | 미리보기 URL을 보고에 붙인다 |
| Production | 원격 `main` push | 사용자가 지시한 병합·push에서만 일어난다 |

- 에이전트는 Vercel CLI로 배포(`vercel deploy --prod`)하지 않는다. 환경변수 조회(`vercel env pull`)만 한다.
- DB 마이그레이션의 원격 적용은 배포와 별도로 사람이 한다([data.md](data.md)).
- 사람이 따라 할 설정·절차(원격 생성, Supabase, 마이그레이션, Vercel 연결·환경변수, Secrets, 롤백)는 [docs/deploy.md](../../../docs/deploy.md)에 있다. 저장소에 있는 배포 설정은 `apps/web/vercel.json`(설치 명령 `yarn install --immutable`)과 `apps/web/package.json`의 `engines.node`(`24.x`)뿐이다. Root Directory(`apps/web`)·환경변수는 Vercel 화면에서 사람이 정한다.
- Preview 확인: 사람이 화면에서 한 번 생성한 ID로 `node tools/preview-check.mjs <Preview 주소> <id>`(GET만). 출력은 보고에 붙인다([docs/deploy.md](../../../docs/deploy.md) §7).

## 5. 원격 저장소

- 지금은 없다. 원격 생성과 첫 push는 사용자 확인 후에 한다. 공개 범위(public/private)는 사용자가 정한다. push 전 확인 목록은 [docs/deploy.md](../../../docs/deploy.md) §1.
