# 외부 스킬 사본

이 폴더는 외부 저장소의 스킬을 **수정 없이** 복사한 것이다. 이 파일(`VENDOR.md`)과 `LICENSE`만 이 저장소에서 추가했다.

| 항목 | 값 |
|---|---|
| 출처 | https://github.com/cloudflare/security-audit-skill (`skills/security-audit/`) |
| 커밋 | `0f8d276b99c3d6ad50bd37c919d8ee76f92c5ba9` (2026-12-16) |
| 라이선스 | MIT, Copyright (c) 2025-2026 Cloudflare, Inc. — 같은 폴더의 `LICENSE` |
| 가져온 날 | 2026-12-17 |

## 규칙

- 이 폴더의 파일은 고치지 않는다. 이 저장소에 맞춘 내용은 [`.security-audit/context.md`](../../../.security-audit/context.md)(스킬이 읽는 조직 맥락 파일)와 [security-audit.md](../../../agents/guides/security-audit.md)(언제 어떤 모드를 쓰나)에 둔다.
- Biome 검사와 포맷 대상에서 빠져 있다(`biome.json`).
- 업데이트: 원본 저장소의 새 커밋을 읽고 → 폴더를 통째로 다시 복사 → 이 표의 커밋·날짜 갱신 → `yarn sync:agents` → PR에 바뀐 스크립트 요약. 공개된 지 7일이 안 된 커밋은 가져오지 않는다([dependencies.md](../../../agents/sensors/environment/dependencies.md)와 같은 기준).
- 예외 기록: 이번 사본(`0f8d276b`)은 공개 하루 만에 사용자 요청으로 들여왔다. 대신 들여오기 전에 모든 스크립트를 읽기 전용으로 검토했다(네트워크는 `deps/scan-deps.cjs`의 명시적 `--yes` 단계뿐, 하위 에이전트는 읽기 전용 권한, eval·난독화·설치 스크립트 없음). 사용 제약은 [security-audit.md](../../../agents/guides/security-audit.md) §3.
