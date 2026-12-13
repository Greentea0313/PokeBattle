# 인수인계 문서 (handoff.md)

## 🎯 작업 배분표

> - **실행 절차**: `"인수인계 문서를 확인해"` 처리는 `.agents/skills/handoff/SKILL.md`를 따름. 역할·대체 순서는 `.agents/rules/collaboration.md` §1.
> - **이 파일 범위**: 활성 Run, 중단 체크포인트, 예약 Run 요약, 직전 완료 Run 1개만 둠. 마감한 Run의 이전 기록은 `docs/archive/handoff-archive.md` 맨 위로 옮김.
> - **실제 수행자 표기**: 2026-12-13부터 MVP 구현은 사용자 지시로 Claude Opus(PM) 한 세션이 Maker·Reviewer를 함께 수행함. 각 행 비고에 실제 수행 모델을 적고, 계획상 교차 리뷰(Argon)가 필요한 Run은 별도 후속 행으로 남김.

### 🚦 활성 Run

#### 🧩 Run: `r1-foundation` *(WBS 4.1 프로젝트 골격·PWA, 4.2 협업 체계)* · **PM**: Claude Opus

- **목표**: 저장소 생성, 경량 협업 파이프라인 이식, Next.js 정적 export·Tailwind·Vitest·PWA 기본 골격 구성
- **브랜치**: `run/4-foundation` · **Base SHA**: `4bb6e3f3cd5b96f0aa0ec4ef97f6e19f2efaacb8` · **Target SHA**: (Maker 완료 시 기록)
- **설계 근거**: SW-04 표 2-1(패키지), SW-03 FR-11-01·FR-11-02(PWA), CR-04(기술), `docs/project-plan.md` §5.3(이식 대상)
- **수용 기준**:
  1. `AGENTS.md`·`CLAUDE.md`·`GEMINI.md`, `.agents/rules` 3종, `.agents/skills` 4종과 `.claude/skills` 동기화 사본, 스키마 2종·검증 스크립트가 있음
  2. `npm run typecheck`·`lint`·`test`·`build` 모두 통과, `out/`에 정적 결과물 생성
  3. SW-04 패키지 구조(`app/`·`components/`·`lib/client/`·`lib/core/`·`functions/`·`scripts/data/`·`mapping/`·`data/`·`config/`·`tests/`)의 자리가 있음
  4. Web App Manifest(standalone·아이콘)와 서비스 워커 등록 코드가 있음(캐시 정책 본 구현은 R5)
  5. 비공식 팬 프로젝트·출처 표기 푸터 자리가 있음(FR-10-03)

| Step | 상태 | 담당 모델 | 역할 | 작업 | 비고 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| 1 | `▶ READY` | Gemini 4 Hydrogen (대체: Claude Sonnet) | Maker | 골격·PWA·협업 파일 | 실제 수행: Claude Opus(PM, 같은 세션) |
| 2 | `⏳ WAITING` | Claude Opus | Reviewer | 정적 리뷰·검사 재실행, `review.json`·`test.json` | PM 기본 리뷰(collaboration.md §2) |
| 3 | `⏳ WAITING` | Claude Opus | PM 마감 | `main` 병합·문서 마감 | |

### 📌 중단 체크포인트

- 없음

### 🗂️ 예약 Run 요약 (자동 착수 안 함)

| Run | WBS | 내용 | 계획 담당 | 리뷰 |
| :--- | :--- | :--- | :--- | :--- |
| `r2-data` | 2.2·5.1·5.2 | 수집 CLI(CBD M8·pokedb M7·PokeAPI ko), 정규화 JSON, 수동 매핑표·매핑 리포트, 데이터 버전 | Hydrogen·Flash | PM |
| `r3-candidates` | 6.1 | 타입 상성·특성 보정, 약점 분석, 역할 판정, 후보 점수(0.6/0.3/0.1, N=15) | Opus(PM) | Argon |
| `r4-recommend-api` | 6.2·6.3 | Pages Function, 요청 제한·캐시, Gemini 구조화 출력, V-01~V-08 검증, 세트 배정, 대체 응답 | Neon·Opus | Argon |
| `r5-ui` | 7.1~7.3 | 검색·선택, 진행·결과 카드·세트, 약점표, 소개·출처, PWA 캐시·오프라인 | Sonnet·Hydrogen | PM |
| `r6-integration` | 8.x·9.x | 통합 리뷰, 대표 입력 30건, 배포 준비 | Opus | Argon |

### ✅ 직전 완료 Run

- 없음
