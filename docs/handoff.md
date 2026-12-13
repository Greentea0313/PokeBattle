# 인수인계 문서 (handoff.md)

## 🎯 작업 배분표

> - **실행 절차**: `"인수인계 문서를 확인해"` 처리는 `.agents/skills/handoff/SKILL.md`를 따름. 역할·대체 순서는 `.agents/rules/collaboration.md` §1.
> - **이 파일 범위**: 활성 Run, 중단 체크포인트, 예약 Run 요약, 직전 완료 Run 1개만 둠. 마감한 Run의 이전 기록은 `docs/archive/handoff-archive.md` 맨 위로 옮김.
> - **실제 수행자 표기**: 2026-12-13부터 MVP 구현은 사용자 지시로 Claude Opus(PM) 한 세션이 Maker·Reviewer를 함께 수행함. 각 행 비고에 실제 수행 모델을 적고, 계획상 교차 리뷰(Argon)가 필요한 Run은 별도 후속 행으로 남김.

### 🚦 활성 Run

#### 🧩 Run: `r4-recommend-api` *(WBS 6.2 Gemini 추천 API, 6.3 응답 검증·대체 응답)* · **PM**: Claude Opus

- **목표**: `POST /api/recommend` Pages Function — 입력 검사(400·409), 요청 제한(분 5·일 50)·응답 캐시(24시간, KV), 후보 계산, Gemini 구조화 출력(8초), V-01~V-08 검증, 세트 배정, 대체 응답, 운영 로그·장애 알림
- **브랜치**: `run/6.2-recommend-api` · **Base SHA**: `824de77` · **Target SHA**: (Maker 완료 시 기록)
- **설계 근거**: SW-04 그림 2-4·2-8·2-9·2-15, 표 2-6, SW-03 IF-02·IF-03·표 2-6·2-7·2-18, FR-02·FR-04·FR-05·FR-13, AT-02~05·AT-10·AT-11
- **수용 기준**:
  1. 응답 형식은 SW-03 표 2-7(status·dataVersion·team[6]·summary·tactics·notice·retryAfter), 20KB 이하(HR-03)
  2. Gemini 응답은 V-01~V-08로 검사, V-07만 걸리면 해당 문장 삭제 후 통과, 그 밖은 대체 응답(FR-05-01·02). 대체 응답도 V-02~06·V-08 만족(FR-05-06)
  3. Gemini 실패(8초 초과·429·5xx·키 없음)는 재시도 없이 대체 응답, 대체 응답은 캐시하지 않음
  4. API 키는 서버 환경 변수에서만 읽고 응답·로그에 넣지 않음(FR-04-08). 로그에 IP 원문 없음(FR-13-03)
  5. 가짜 Gemini 응답으로 각 검증 규칙 거절, 시간 초과·429, 요청 제한·캐시를 Vitest로 확인(AT-04·05·10)

| Step | 상태 | 담당 모델 | 역할 | 작업 | 비고 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| 1 | `🔄 IN_PROGRESS` | Gemini 4 Neon(6.2)·Claude Opus(6.3) | Maker | 서버 함수·검증·대체 응답·Vitest | 실제 수행: Claude Opus(같은 세션). 허용: `functions/**`, `lib/core/**`, `tests/**`, `package.json`, `wrangler.toml`, 루트 운영 문서 |
| 2 | `⏳ WAITING` | Gemini 4 Argon (대체: Claude Opus) | Reviewer | 정적 리뷰·검사 | 실제 수행 예정: Claude Opus 자체 리뷰 |
| 3 | `⏳ WAITING` | Claude Opus | PM 마감 | 병합·문서 마감 | |

### 📌 중단 체크포인트

- 없음

### 🗂️ 예약 Run 요약 (자동 착수 안 함)

| Run | WBS | 내용 | 계획 담당 | 리뷰 |
| :--- | :--- | :--- | :--- | :--- |
| `r5-ui` | 7.1~7.3 | 검색·선택, 진행·결과 카드·세트, 약점표, 소개·출처, PWA 캐시·오프라인 | Sonnet·Hydrogen | PM |
| `argon-cross-review` | 8.3 | R3·R4(PM 구현분) Gemini 4 Argon 교차 리뷰 — 사용자가 Gemini로 전환해 진행 | Argon | - |
| `r6-integration` | 8.x·9.x | 통합 리뷰, 대표 입력 30건, 배포 준비 | Opus | Argon |

### ✅ 직전 완료 Run

#### ✅ Run: `r3-candidates` *(WBS 6.1)* — 2026-12-13 마감

- **브랜치**: `run/6.1-candidates` · Base `377f5dd2a025c5775c039cc3e615788cdeb32260` · Target `67034aac797a73e5c9cbcf9f9610792a4e7c0cf7` · 산출물 `f08621c` · `main` 병합 `824de77`
- **결과**: `lib/core` 타입 상성(독립 18×18 표 대조)·특성 보정 16종·약점 분석(빨강·노랑·주의·든든·막아 줄 팀원)·역할 판정, `functions/lib/candidates.ts` 후보 점수(0.6/0.3/0.1, N=15, 같은 종 1개, 데이터 부족 시 CBD 동료 순위)
- **검증**: typecheck·lint·Vitest(11파일 44건, PR-04 50ms 포함)·build 통과
- **리뷰**: `artifacts/r3-candidates/iteration-01/` — Claude Opus 자체 리뷰(계획상 Argon은 예약 행), P3 2건(선봉 판정 비율 33%로 높음 → 규칙 결정 필요, 데이터 부족 후보의 근거 표시 문구), P4 1건(메가 여러 마리 허용 여부)

| Step | 상태 | 담당 모델 | 역할 | 비고 |
| :---: | :---: | :--- | :--- | :--- |
| 1 | `✅ DONE (SHA: 67034aa)` | Claude Opus | Maker | |
| 2 | `✅ DONE (SHA: f08621c)` | Gemini 4 Argon | Reviewer | 실제 수행: Claude Opus 자체 리뷰. Argon 교차 리뷰는 예약 |
| 3 | `✅ DONE (main 824de77)` | Claude Opus | PM 마감 | |
