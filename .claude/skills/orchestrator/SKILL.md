---
name: orchestrator
description: Register a Run (objective, acceptance criteria, branch, Maker/Reviewer assignment) in docs/handoff.md and close it out after review (merge into main, docs update). PM (Claude Opus) role.
---

# PM: Run 등록·마감

## 등록

1. 요청 하나를 Run 하나로 정함. WBS 번호(SW-01 표 4-1)를 붙여 run ID를 `r<n>-<이름>`(소문자·하이픈)으로, 브랜치를 `run/<WBS>-<이름>`으로 정함.
2. 작업 트리가 깨끗한지 확인함(`git status --short`). 남의 변경은 지우거나 stash 하지 않고 사용자에게 알림.
3. `main`의 현재 SHA를 Base SHA로 적고 브랜치를 만듦.
4. `docs/handoff.md` `### 🚦 활성 Run`에 Run 블록을 씀: 목표, Base SHA, 브랜치, 설계 근거 절 포인터, 수용 기준(8줄 이내), Step 표(Maker·Reviewer·PM 마감, 담당 모델과 대체 모델, 허용 파일).
5. 실행할 Step 하나만 `▶ READY`, 나머지는 `⏳ WAITING`. 다음 모델과 `"인수인계 문서를 확인해"`를 안내함.

## 마감

1. `review.json` `status`가 `clean`이거나 남은 지적이 P3·P4뿐인지, `test.json`이 `passed`인지 확인함.
2. `git switch main && git merge --no-ff run/<WBS>-<이름>`. 병합 직후 행을 `🔄 IN_PROGRESS (main 병합 <sha>)`로 적고 `docs/handoff.md`만 커밋함.
3. `main`에서 검사(typecheck·lint·test·build)를 다시 돌림.
4. 문서 마감: `docs/handoff.md` 직전 완료 Run 교체(이전 기록은 `docs/archive/handoff-archive.md` 맨 위로), `docs/progress.md`·`docs/changelog.md` 맨 위 항목 추가. 남은 P3·P4는 후속 후보로 적음.
5. 병합된 run 브랜치는 사용자 확인 후에만 지움.
