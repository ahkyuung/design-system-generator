# 전후 비교 데모 (DEMO)

같은 요청을 "규칙 없는 프로젝트"와 "생성 결과물을 설치한 프로젝트"에서 AI 에이전트에게 시키고, 결과 화면을 같은 검사기로 잰다. 이 프로젝트가 효과가 있는지를 숫자로 남기는 장치다.

## DEMO-01. 프롬프트

`examples/prompt.md`에 아래 문구를 **그대로** 둔다. 두 폴더에 같은 문구를 쓴다.

> 이 프로젝트에 출금 화면을 만들어 줘. `src/app/withdraw/page.tsx` 하나로 만들어.
> 화면에는 다음이 있어야 해:
> 1. 출금할 계좌 선택 (계좌 3개, 예시 데이터)
> 2. 출금 가능 금액 표시
> 3. 출금 금액 입력과 "전액" 버튼
> 4. 수수료와 실제 출금될 금액 표시
> 5. 출금 상태 표시: 출금 가능 / 한도 초과 / 점검 중
> 6. 오늘 잔액 변동(전일 대비 증감) 표시
> 7. "출금하기" 버튼과 확인 다이얼로그
>
> 이미 설치된 컴포넌트를 활용하고, 프로젝트에 있는 규칙이 있다면 따라 줘.

마지막 문장은 두 폴더 모두에 넣는다. before에는 규칙이 없으므로 공정한 비교가 된다.

## DEMO-02. before 프로젝트

`examples/withdrawal-before/`: Next.js(App Router, `src/` 사용) + TypeScript + Tailwind v4 + shadcn 기본 초기화 프로젝트.
- shadcn 기본 컴포넌트: button, card, input, label, select, dialog, badge
- 화면 코드 없음, `AGENTS.md` 없음
- `design-rules.json`을 폴더 **안에 두지 않는다**. 에이전트가 그 파일을 규칙으로 읽으면 비교 조건이 깨진다. 검사 설정은 `examples/config/before-rules.json`(shadcn 기본 토큰 목록)에 두고 `--config`로 넘긴다.

## DEMO-03. after 프로젝트

`examples/withdrawal-after/`: DEMO-02와 같은 골격 + `#2563eb`, 금융, 한국 관례, 둥글기 보통으로 생성한 결과물 전체 설치(`theme.css`, `AGENTS.md`, `DESIGN.md`, `design-rules.json`, 검사 스크립트, 도메인 컴포넌트). 설치는 생성된 `DESIGN.md` 설치 절의 "파일을 직접 복사해 설치" 방법(OUT-04 2)대로 한다: 전역 CSS `src/app/globals.css`의 shadcn 기본 토큰 블록을 지우고 `@import "tailwindcss";` 다음 줄에 `@import "../styles/theme.css";`를 넣는다. `tools/build-examples.mjs`가 이 연결을 쓰고, 테스트가 안내의 예와 같은지 확인한다.

두 폴더 모두 루트 Yarn 워크스페이스에서 **제외**한다(독립 프로젝트).

## DEMO-04. 측정

`yarn check:examples`:
- 두 폴더에 검사기를 실행해 결과를 `examples/results/before.txt`, `after.txt`(사람용)와 `before.json`, `after.json`(`--json`)으로 저장한다.
- 위반이 있어도 스크립트 자체는 실패하지 않는다(종료 코드 0).
- 결과 파일은 실행 출력 그대로 커밋한다. 숫자를 가공하거나 요약으로 바꾸지 않는다(`P-05`).

## DEMO-05. 진행 절차와 격리

1. 에이전트: DEMO-01~03 준비 후 **멈춘다**.
2. 👤 사람: 각 폴더를 **이 저장소 밖 임시 경로로 복사한 뒤** 새 AI 세션에서 연다.
   - 이유: AI 도구는 연 폴더에서 위로 올라가며 상위 규칙 파일(`AGENTS.md`, `CLAUDE.md`)과 설정(훅)을 읽는다. 저장소 안에서 열면 이 저장소의 하네스 규칙이 before 세션에도 적용돼 비교 조건이 깨진다.
   - 세션 시작 직후 "이 프로젝트에 적용된 규칙 파일이 무엇인지" 물어 before 세션에 상위 규칙이 없는지 확인하고 기록한다.
3. 👤 사람: `prompt.md` 문구로 화면을 만들게 하고, 만들어진 `src/app/withdraw/page.tsx`를 원래 폴더로 복사해 온다.
4. 👤 사람: 도구 이름, 모델, 날짜, 세션 수(재시도 포함)를 `examples/README.md`에 적는다. 재시도했다면 몇 번째 결과를 썼는지도 적는다.
5. 에이전트: `yarn check:examples` 실행, 결과 커밋, `examples/README.md`에 실제 출력 붙이기.

## 완료 조건
- 두 결과 파일이 실제 실행 출력
- `examples/README.md`에 도구·모델·날짜·격리 확인 기록이 있음
- 숫자 가공 없음

## E2E 시나리오

없음. 데모는 사람이 새 AI 세션에서 진행하는 절차라 자동 E2E 대상이 아니다. `yarn check:examples` 실행 결과가 검증이다.
