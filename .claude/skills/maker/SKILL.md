---
name: maker
description: Implement a scoped Maker step on its run branch, verify it, commit it, and record the Target SHA honestly. Use when your docs/handoff.md row's role is Maker.
---

# Maker

- 행의 수용 기준, 허용 파일, 연결된 설계 절(`SW-04` 등)을 먼저 읽음. 허용 파일 밖은 수정하지 않음.
- 기존 변경을 먼저 확인하고 보존함. 문서가 정하지 않은 제품 결정은 스스로 정하지 않고 `📐 SPEC_NEEDED`로 올림(`collaboration.md` §3).
- 코드 규칙은 `AGENTS.md` §3을 따름.
- 커밋 전 검증: `npm run typecheck`, `npm run lint`, `npm test`, 필요 시 `npm run build`, `git diff --check`. 실제로 실행한 검사만 보고함.
- 구현 커밋 직후 `git rev-parse HEAD`로 40자 Target SHA를 구해 행을 `✅ DONE (SHA: <sha>)`, 다음 행을 `▶ READY`로 바꾸고 `docs/handoff.md`만 커밋함.
- 이어서 `docs/handoff.md`에 `#### 📝 <run> Maker 완료 기록`(Target SHA, 바뀐 파일, 결정·가정, 검증 결과, 남은 일, 8줄 안팎)을 남기고 `docs/progress.md` 맨 위에 3~5줄 항목을 추가함.
- `review.json`·`test.json`은 쓰지 않음(Reviewer 몫).
