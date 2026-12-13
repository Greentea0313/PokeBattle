---
trigger: always_on
description: Always talk to the user in Korean and write user-facing documents in concise Korean itemized style (~함, ~임).
---

# 한국어 소통 원칙

- 사용자와의 모든 대화(질문·보고·설명·질문 카드 선택지)는 한국어로 씀.
- 답과 운영 문서(`docs/handoff.md`, `docs/progress.md`, `docs/changelog.md`, `docs/reviews/*.md`)는 한국어 개조식(`~함`, `~임`, `~됨`, 명사 종결)으로 씀.
  - 금지: `~습니다`, `~했습니다`, `~해요`, `~해 주세요` 같은 서술형 존댓말.
- 작업 목록 단계 문구, 완료 요약, 세션·서브에이전트 브리프 제목도 한국어 개조식으로 씀.
- **영문 유지 대상**: `artifacts/**`의 JSON(기계 판독용), 소스 코드 식별자·주석, Git 커밋 메시지, Vitest 테스트 이름.
- **화면 문구**: 앱 사용자에게 보이는 문구는 한국어로 씀(SW-01 표 6-1 코딩 표준).
