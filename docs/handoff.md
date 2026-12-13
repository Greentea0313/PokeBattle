# 인수인계 문서 (handoff.md)

## 🎯 작업 배분표

> - **실행 절차**: `"인수인계 문서를 확인해"` 처리는 `.agents/skills/handoff/SKILL.md`를 따름. 역할·대체 순서는 `.agents/rules/collaboration.md` §1.
> - **이 파일 범위**: 활성 Run, 중단 체크포인트, 예약 Run 요약, 직전 완료 Run 1개만 둠. 마감한 Run의 이전 기록은 `docs/archive/handoff-archive.md` 맨 위로 옮김.
> - **실제 수행자 표기**: 2026-12-13부터 MVP 구현은 사용자 지시로 Claude Opus(PM) 한 세션이 Maker·Reviewer를 함께 수행함. 각 행 비고에 실제 수행 모델을 적고, 계획상 교차 리뷰(Argon)가 필요한 Run은 별도 후속 행으로 남김.

### 🚦 활성 Run

#### 🧩 Run: `r7-sets` *(WBS 7.2 후속: SCR-04 추천 세트 상세)* · **PM**: Claude Opus

- **목표**: 결과 카드의 [추천 세트] 펼치기 — 특성 → 성격(오르는·내리는 능력치) → 능력 포인트 방향 → 지닌물건 → 기술 4개를 공식 한국어 이름·사용률 막대로 표시, 배정된 세트(지닌물건 겹침 없음), 2~3위 대안 세트 토글, 체크 목록(입력 조합별 localStorage), 데이터 부족·없음 안내
- **브랜치**: `run/7.2-sets` · **Base SHA**: `d6a7f21` · **Target SHA**: (Maker 완료 시 기록)
- **설계 근거**: SW-03 UC-07(표 2-22)·FR-07-01~08, SW-04 SetPanel·ChecklistStore(그림 2-10)
- **수용 기준**:
  1. 게임 입력 순서와 공식 한국어 이름, 항목별 사용률 % + 막대(FR-07-01·02·05)
  2. 성격은 "명랑: 스피드↑ 특수공격↓" 형식(FR-07-03), 능력 포인트는 투자 방향 + 상위 배분 사용률(FR-07-04)
  3. API가 배정한 setRank 세트를 먼저 보여 줌(FR-07-06), 대안 세트 토글(FR-07-07)
  4. 체크 상태는 데이터 버전 + 입력 조합 + 팀원별로 브라우저에만 저장(FR-07-08)
  5. 세트 데이터 부족 시 기술·아이템 상위만, 없으면 "아직 충분한 데이터가 없어요"(UC-07 2a·예외)
  6. 대체 응답 안내 문구를 SW-03 원문으로 복원(R5-P3-2), 세트 파일도 서비스 워커가 캐시
  7. typecheck·lint·test·build 통과

| Step | 상태 | 담당 모델 | 역할 | 작업 | 비고 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| 1 | `🔄 IN_PROGRESS` | Claude Sonnet | Maker | 세트 파일 생성·SetPanel·ChecklistStore·Vitest | 실제 수행: Claude Opus(같은 세션). 허용: `components/**`, `lib/**`, `scripts/data/**`, `public/sw.js`, `package.json`, `.gitignore`, `tests/**`, 루트 운영 문서 |
| 2 | `⏳ WAITING` | Claude Opus | Reviewer | 정적 리뷰·검사 | |
| 3 | `⏳ WAITING` | Claude Opus | PM 마감 | 병합·문서 마감 | |

### 📌 중단 체크포인트

- 없음

### 🗂️ 예약 Run 요약 (자동 착수 안 함)

| Run | WBS | 내용 | 계획 담당 | 리뷰 |
| :--- | :--- | :--- | :--- | :--- |
| `argon-cross-review` | 8.3 | R3·R4(PM 구현분) Gemini 4 Argon 교차 리뷰 — 사용자가 Gemini로 전환해 진행 | Argon | - |
| `r8-ops` | 9.x | 장애 알림(Discord, FR-13-02), KV 쓰기 한도 대책(R4-P4-2), 용어 도움말(FR-09), 설치 안내(FR-11-04), SW 캐시 버전 자동화 | Opus | Argon |

### ✅ 직전 완료 Run

#### ✅ Run: `r6-integration` *(WBS 8.x)* — 2026-12-13 마감 · **MVP 완료**

- **브랜치**: `run/8-integration` · Base `ac58b4e` · Target `3119117a7e8c4b4b6b2de0ea811abb4f2a36c99f` · 산출물 `d901fa9` · `main` 병합 `2e9a681`
- **결과**: 대표 입력 30건(1마리 10·메가 5·폼 5·데이터 부족 3·2마리 7)을 추천 처리 흐름 전체로 확인 — 대체 응답·AI 응답 모두 규칙 통과, 20KB 이하, 대체 응답 1초 이내. README에 MVP 범위·실행 방법 정리
- **검증**: typecheck·lint·Vitest(18파일 88건)·build 통과
- **남은 확인(사용자 환경 필요)**: 실제 Gemini 호출(키 등록 후), Cloudflare KV, 실제 브라우저의 서비스 워커·오프라인

| Step | 상태 | 담당 모델 | 역할 | 비고 |
| :---: | :---: | :--- | :--- | :--- |
| 1 | `✅ DONE (SHA: 3119117)` | Claude Opus | Maker | |
| 2 | `✅ DONE (SHA: d901fa9)` | Claude Opus | Reviewer | |
| 3 | `✅ DONE (main 2e9a681)` | Claude Opus | PM 마감 | |
