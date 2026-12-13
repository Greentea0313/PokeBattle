---
name: handoff
description: Pick up and execute the active Run step from docs/handoff.md when the user says "인수인계 문서를 확인해", record milestones so a sudden stop can be resumed, and leave a checkpoint when handing over.
---

# 인수인계 절차

`docs/handoff.md`가 모델 사이의 공용 작업 배분표임. 맨 위 `## 🎯 작업 배분표`에 활성 Run, 중단 체크포인트, 직전 완료 Run만 둠.

## 1. "인수인계 문서를 확인해"

질문 없이 바로 실행함.

1. `docs/handoff.md` 맨 위만 읽음.
2. 과제 고르기: `⚠️ HANDOVER_NEEDED` → `🔄 IN_PROGRESS`(이전 모델이 멈춘 행) → `📐 SPEC_NEEDED` → `▶ READY` 순. `📐 SPEC_NEEDED`는 PM(Opus) 또는 Argon만 처리함.
3. 중단 복구: `git status --short`, `git log --oneline -5`로 이전 모델이 남긴 변경·커밋을 확인하고 보존함. 이미 끝난 부분은 다시 하지 않음.
4. 역할 스킬 읽기: Maker → `maker`, Reviewer → `reviewer`, PM 마감·Run 등록 → `orchestrator`.
5. 행에 적힌 브랜치(`run/<WBS>-<이름>`)와 허용 파일 안에서만 작업함.
6. **마일스톤 기록**: 남은 사용량을 알 수 없으므로, 되돌리기 어려운 단계(구현 커밋, 리뷰 산출물 커밋, `main` 병합) 직후 행 상태를 바꾸고 `docs/handoff.md`만 따로 커밋함(`git commit --only docs/handoff.md`).
7. 끝나면 내 행을 `✅ DONE (SHA: <sha>)`, 다음 `⏳ WAITING` 행을 `▶ READY`로 바꿈. 막히면 `🛑 BLOCKED`와 이유를 적음.
8. 보고: 한 일, 실제로 실행한 검증, 다음 담당 모델과 `"인수인계 문서를 확인해"` 안내.

## 2. 계획된 인계

- 끝까지 못 할 것이 미리 보이면 작업을 저장하고 행을 `⚠️ HANDOVER_NEEDED`, 담당을 `~~현재 모델~~ ➡️ 대체 모델`(`.agents/rules/collaboration.md` §1)로 바꿈.
- `### 📌 중단 체크포인트`에 ① 끝낸 일 ② 남은 일 ③ 결정·가정 ④ 실행한 테스트를 적음.
