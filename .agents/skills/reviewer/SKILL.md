---
name: reviewer
description: Read-only static review of a Run between an exact Base SHA and Target SHA, plus re-running the checks, written as schema-valid review.json and test.json. Use when your docs/handoff.md row's role is Reviewer.
---

# Reviewer

- Run 블록의 Base SHA와 Maker가 적은 Target SHA를 그대로 씀. 없거나 `git merge-base --is-ancestor <Target> HEAD`가 실패하면 `🛑 BLOCKED`. 범위를 커밋 기록에서 추측하지 않음.
- `git diff <Base> <Target>`만 수용 기준·설계 절과 대조해 리뷰함. 구현 파일은 수정하지 않음.
- 지적마다 등급(`P1`~`P4`), 파일, 줄, 근거, 영향, 권고를 적음. 지적이 없으면 `status: clean`.
  - P1: 잘못된 추천·키 노출·데이터 이용 조건 위반 등 출시 불가. P2: 수용 기준 미충족. P3: 품질·유지보수 문제. P4: 선택 개선.
- Target에서 검사를 다시 실행함: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`. 못 돌린 검사는 `skipped`로 기록하고 통과로 쓰지 않음.
- 산출물: `artifacts/<run_id>/iteration-NN/review.json`(role `static-review`), `test.json`(role `dynamic-test`, 로컬 실행은 `sandbox: "unavailable"`). 비밀 값·원본 로그는 넣지 않음.
- 검증:
  - `python -X utf8 scripts/collaboration/validate_collaboration_artifact.py --artifact <경로>/review.json --schema artifacts/schemas/review.schema.json`
  - `python -X utf8 scripts/collaboration/validate_collaboration_artifact.py --artifact <경로>/test.json --schema artifacts/schemas/test.schema.json`
- 산출물을 run 브랜치에 커밋하고 행을 `✅ DONE (SHA: <산출물 커밋>)`, PM 마감 행을 `▶ READY`로 바꿈.
- P1·P2가 있으면 다음 iteration의 Maker 행을 등록하도록 PM에게 넘김(최대 2회).
