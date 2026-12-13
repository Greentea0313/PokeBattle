# 인수인계 문서 (handoff.md)

## 🎯 작업 배분표

> - **실행 절차**: `"인수인계 문서를 확인해"` 처리는 `.agents/skills/handoff/SKILL.md`를 따름. 역할·대체 순서는 `.agents/rules/collaboration.md` §1.
> - **이 파일 범위**: 활성 Run, 중단 체크포인트, 예약 Run 요약, 직전 완료 Run 1개만 둠. 마감한 Run의 이전 기록은 `docs/archive/handoff-archive.md` 맨 위로 옮김.
> - **실제 수행자 표기**: 2026-12-13부터 MVP 구현은 사용자 지시로 Claude Opus(PM) 한 세션이 Maker·Reviewer를 함께 수행함. 각 행 비고에 실제 수행 모델을 적고, 계획상 교차 리뷰(Argon)가 필요한 Run은 별도 후속 행으로 남김.

### 🚦 활성 Run

#### 🧩 Run: `r5-ui` *(WBS 7.1 검색·선택, 7.2 결과 카드·세트, 7.3 약점표, 7.4 PWA·오프라인)* · **PM**: Claude Opus

- **목표**: SCR-01~06 화면 — 검색(부분 일치·초성, 최대 8개, 키보드), 칩 2개, 추천 요청(15초 시간 제한·3초 재요청 간격·진행 문구), 결과 카드 6장·역할 배지·근거 막대·상세 전술, 세트(게임 입력 순서·사용률 막대·대안 세트), 타입 약점표, 데이터 기준 배지, 소개·출처, 오프라인 안내, 서비스 워커 캐시(R1-P3 해소)
- **브랜치**: `run/7-ui` · **Base SHA**: `65e193a` · **Target SHA**: (Maker 완료 시 기록)
- **설계 근거**: SW-03 SCR-01~06·FR-01·FR-06~FR-11, SW-04 화면 클래스(SearchBox·RecommendController·ResultView·SetPanel·WeaknessTable)
- **수용 기준**:
  1. 검색: 공백 무시 부분 일치, 초성 검색, 8개, ↑↓·Enter·Esc, M-C 포켓몬만, 폼·메가 별도 항목(FR-01)
  2. 결과: 입력 → 추천 순 6장, "내가 고른 포켓몬", 역할 한 줄 설명, 근거는 펼치기, 대체 응답 배너와 [다시 시도], 429 남은 시간(FR-02·FR-06, EX-08·EX-12)
  3. 세트: 특성 → 성격(↑↓) → 능력 포인트 방향 → 지닌물건 → 기술 4개, 사용률 막대, 배정된 세트, 대안 토글(FR-07)
  4. 약점표: 18타입 마릿수, 빨강·노랑, 특성 보정 표시, 주의·든든 배지, 막아 줄 팀원(FR-08)
  5. 배지·푸터 문구는 데이터 버전에서 자동 생성(FR-10), 오프라인 안내·SW 캐시·새 버전 알림(FR-11)
  6. typecheck·lint·test·build 통과
- **배정 변경**: 계획상 Claude Sonnet(UI). 이번 세션은 Claude Opus가 같은 세션에서 수행

| Step | 상태 | 담당 모델 | 역할 | 작업 | 비고 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| 1 | `🔄 IN_PROGRESS` | Claude Sonnet | Maker | 화면·컴포넌트·SW·Vitest | 실제 수행: Claude Opus(같은 세션). 허용: `app/**`, `components/**`, `lib/client/**`, `lib/core/**`, `public/**`, `tests/**`, 루트 운영 문서 |
| 2 | `⏳ WAITING` | Claude Opus | Reviewer | 정적 리뷰·검사 | |
| 3 | `⏳ WAITING` | Claude Opus | PM 마감 | 병합·문서 마감 | |

### 📌 중단 체크포인트

- 없음

### 🗂️ 예약 Run 요약 (자동 착수 안 함)

| Run | WBS | 내용 | 계획 담당 | 리뷰 |
| :--- | :--- | :--- | :--- | :--- |
| `argon-cross-review` | 8.3 | R3·R4(PM 구현분) Gemini 4 Argon 교차 리뷰 — 사용자가 Gemini로 전환해 진행 | Argon | - |
| `r6-integration` | 8.x·9.x | 통합 리뷰, 대표 입력 30건, 배포 준비 | Opus | Argon |

### ✅ 직전 완료 Run

#### ✅ Run: `r4-recommend-api` *(WBS 6.2·6.3)* — 2026-12-13 마감

- **브랜치**: `run/6.2-recommend-api` · Base `824de77` · Target `76c6c50`(1회차) → `d229acd291d94b6e8bcf69f2c274afa275443146`(2회차) · 산출물 `dfeab7e` · `main` 병합 `65e193a`
- **결과**: `functions/api/recommend.ts` — 입력 검사(400·409), KV 요청 제한(분 5·일 50, IP 해시)·응답 캐시(AI 응답만 24시간), 후보 ID enum 응답 스키마, Gemini 8초·재시도 없음, V-01~V-08(V-07은 「」 표시 이름으로 문장 삭제), 세트 배정, 대체 응답 문장 틀, 요청당 JSON 로그(IP·키 없음)
- **검증**: typecheck·lint·Vitest(13파일 71건)·build·함수 번들(2.0MB, gzip 220KB) 통과. **실제 Gemini 호출은 미확인**(키 없음)
- **리뷰**: 1회차 P2 1·P3 4·P4 1 → KV 실패 시 500(R4-P3-2) 수정 → 2회차 P2 1(실제 Gemini 미확인)·P3 3(짧은 이름 V-07 미검사, KV 미설정 시 메모리 동작, 장애 알림 미구현)·P4 2
- **사용자 할 일**: `GEMINI_API_KEY` Secret 등록, KV 네임스페이스 생성 후 `wrangler.toml`에 id 입력, `RATE_LIMIT_SALT` Secret(README)

| Step | 상태 | 담당 모델 | 역할 | 비고 |
| :---: | :---: | :--- | :--- | :--- |
| 1 | `✅ DONE (SHA: d229acd)` | Gemini 4 Neon·Claude Opus | Maker | 실제 수행: Claude Opus(같은 세션) |
| 2 | `✅ DONE (SHA: dfeab7e)` | Gemini 4 Argon | Reviewer | 실제 수행: Claude Opus 자체 리뷰. Argon 교차 리뷰는 예약 |
| 3 | `✅ DONE (main 65e193a)` | Claude Opus | PM 마감 | |
