# 인수인계 문서 (handoff.md)

## 🎯 작업 배분표

> - **실행 절차**: `"인수인계 문서를 확인해"` 처리는 `.agents/skills/handoff/SKILL.md`를 따름. 역할·대체 순서는 `.agents/rules/collaboration.md` §1.
> - **이 파일 범위**: 활성 Run, 중단 체크포인트, 예약 Run 요약, 직전 완료 Run 1개만 둠. 마감한 Run의 이전 기록은 `docs/archive/handoff-archive.md` 맨 위로 옮김.
> - **실제 수행자 표기**: 2026-12-13부터 MVP 구현은 사용자 지시로 Claude Opus(PM) 한 세션이 Maker·Reviewer를 함께 수행함. 각 행 비고에 실제 수행 모델을 적고, 계획상 교차 리뷰(Argon)가 필요한 Run은 별도 후속 행으로 남김.

### 🚦 활성 Run

#### 🧩 Run: `r3-candidates` *(WBS 6.1 후보 계산, 7.3 약점표의 계산부)* · **PM**: Claude Opus

- **목표**: 공용 로직(`lib/core`)의 타입 상성·특성 보정·약점 분석·역할 판정과 후보 점수 계산(동시 등장 0.6·타입 보완 0.3·역할 보정 0.1, 후보 15)
- **브랜치**: `run/6.1-candidates` · **Base SHA**: (등록 커밋 직전 `main`) `377f5dd` · **Target SHA**: (Maker 완료 시 기록)
- **설계 근거**: SW-04 그림 2-3·표 2-3(TypeChart·AbilityModifier·WeaknessAnalyzer·RoleClassifier·CandidateScorer·CoOccurrenceIndex), SW-03 FR-03·FR-08, AT-06·AT-07
- **수용 기준**:
  1. 18×18 상성표가 독립 인코딩 표와 모두 일치(FR-08-05), 부유·저수·축전·타오르는불꽃·두꺼운지방 등 특성 보정과 보정 표시(FR-08-02)
  2. 약점표: 타입별 4배·2배·반감·1/4·무효 마릿수, 빨강(약점 3↑·반감 0)·노랑(약점 2↑), 주의 배지 2~3개·든든한 타입, 막아 줄 팀원(FR-08-01~06)
  3. 후보: 입력·같은 종 제외, 순위 가중 비율, 입력 데이터 부족 시 CBD 동료 순위로 대체(EX-07), 같은 입력 → 같은 순서(FR-03-05), 50ms 이내(PR-04)
  4. 가중치·N은 `config/scoring.json`에서만 읽음(FR-03-03)
  5. typecheck·lint·test·build 통과
- **리뷰**: PM 구현 Run이므로 계획상 Gemini 4 Argon 리뷰(collaboration.md §2). 이번에는 PM 자체 리뷰로 진행하고 Argon 교차 리뷰를 후속 행으로 남김

| Step | 상태 | 담당 모델 | 역할 | 작업 | 비고 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| 1 | `🔄 IN_PROGRESS` | Claude Opus | Maker | 공용 로직·후보 계산·Vitest | 허용: `lib/core/**`, `functions/lib/**`, `tests/**`, 루트 운영 문서 |
| 2 | `⏳ WAITING` | Gemini 4 Argon (대체: Claude Opus) | Reviewer | 정적 리뷰·검사 | 실제 수행 예정: Claude Opus 자체 리뷰 |
| 3 | `⏳ WAITING` | Claude Opus | PM 마감 | 병합·문서 마감 | |

### 📌 중단 체크포인트

- 없음

### 🗂️ 예약 Run 요약 (자동 착수 안 함)

| Run | WBS | 내용 | 계획 담당 | 리뷰 |
| :--- | :--- | :--- | :--- | :--- |
| `r4-recommend-api` | 6.2·6.3 | Pages Function, 요청 제한·캐시, Gemini 구조화 출력, V-01~V-08 검증, 세트 배정, 대체 응답 | Neon·Opus | Argon |
| `r5-ui` | 7.1~7.3 | 검색·선택, 진행·결과 카드·세트, 약점표, 소개·출처, PWA 캐시·오프라인 | Sonnet·Hydrogen | PM |
| `argon-cross-review` | 8.3 | R3·R4(PM 구현분) Gemini 4 Argon 교차 리뷰 — 사용자가 Gemini로 전환해 진행 | Argon | - |
| `r6-integration` | 8.x·9.x | 통합 리뷰, 대표 입력 30건, 배포 준비 | Opus | Argon |

### ✅ 직전 완료 Run

#### ✅ Run: `r2-data` *(WBS 2.2·5.1·5.2)* — 2026-12-13 마감

- **브랜치**: `run/5-data` · Base `763c27c44b0d45de3e387e2161b20ae118d17c6e` · Target `12dd46401a19c010aded80c58bb05a8c9347484b` · 산출물 `ba1d34c` · `main` 병합 `377f5dd`
- **결과**: `node scripts/data/cli.mts`(= `npm run data`) — CBD M8(262마리, 1.1초 간격)·pokedb M8(164팀)·PokeAPI CSV 17종 어댑터, 정규화 342항목(메가 80), 세트·동시 등장(순위 가중)·사전·상위 팀·데이터 버전 `M-C.M8.20261201.p8-20261211`, 스프라이트 342개(1.4MB), 매핑 누락 시 실패
- **결정**: 원본은 `data/raw/`(git 제외, CBD 미러 금지)에 두고 `data/raw-manifest.json`에 URL·SHA-256 기록. 신규 폼 이름 50개는 공식 명명 규칙으로 생성하고 리포트에 "확인 권장"으로 남김
- **검증**: typecheck·lint·Vitest(7파일 27건)·build·CLI 재실행 통과
- **리뷰**: `artifacts/r2-data/iteration-01/` — Claude Opus 자체 리뷰, P3 3건(원본 미보관 결정 확인 필요, 규칙 생성 이름 50개 검수 필요, 세트가 항목별 사용률 조합이라는 한계 → R5 표시 문구), P4 1건

| Step | 상태 | 담당 모델 | 역할 | 비고 |
| :---: | :---: | :--- | :--- | :--- |
| 1 | `✅ DONE (SHA: 12dd464)` | Gemini 4 Hydrogen·Gemini 3.8 Flash | Maker | 실제 수행: Claude Opus(PM, 같은 세션) |
| 2 | `✅ DONE (SHA: ba1d34c)` | Claude Opus | Reviewer | |
| 3 | `✅ DONE (main 377f5dd)` | Claude Opus | PM 마감 | |
