# 인수인계 문서 (handoff.md)

## 🎯 작업 배분표

> - **실행 절차**: `"인수인계 문서를 확인해"` 처리는 `.agents/skills/handoff/SKILL.md`를 따름. 역할·대체 순서는 `.agents/rules/collaboration.md` §1.
> - **이 파일 범위**: 활성 Run, 중단 체크포인트, 예약 Run 요약, 직전 완료 Run 1개만 둠. 마감한 Run의 이전 기록은 `docs/archive/handoff-archive.md` 맨 위로 옮김.
> - **실제 수행자 표기**: 2026-12-13부터 MVP 구현은 사용자 지시로 Claude Opus(PM) 한 세션이 Maker·Reviewer를 함께 수행함. 각 행 비고에 실제 수행 모델을 적고, 계획상 교차 리뷰(Argon)가 필요한 Run은 별도 후속 행으로 남김.

### 🚦 활성 Run

#### 🧩 Run: `r2-data` *(WBS 2.2 스냅샷 수집, 5.1 정규화, 5.2 매핑표)* · **PM**: Claude Opus

- **목표**: 수집·정규화 CLI로 레귤레이션 M-C 시즌 M8 정규화 데이터(`data/*.json`)와 데이터 버전, 한국어 이름 매핑·누락 리포트를 만듦
- **브랜치**: `run/5-data` · **Base SHA**: `763c27c44b0d45de3e387e2161b20ae118d17c6e` · **Target SHA**: (Maker 완료 시 기록)
- **설계 근거**: SW-04 그림 2-6·그림 2-12(데이터 갱신), SW-03 FR-12·IF-04~06·CR-05·CR-06, `docs/project-plan.md` §3.5~3.7
- **결정(2026-12-13)**:
  - CBD `Current`는 이제 M9이므로 `season=M8`을 명시해 받음(CBD M8 최종 스냅샷 2026-12-01)
  - 동시 등장 비율은 pokedb **M8**(164팀)로 계산함(사용자 선택, SW-03 UC-12 1a). 앞선 M7 결정을 대체함
  - 메가진화는 CBD에서 지닌물건으로만 드러나므로, 메가스톤이 지닌물건 상위에 있으면 메가 폼을 별도 항목으로 만들고 세트의 지닌물건을 그 메가스톤으로 고정함(FR-01-04, V-08)
- **수용 기준**:
  1. `node scripts/data/cli.mts`가 CBD·pokedb·PokeAPI를 소스별 어댑터로 받고 요청 사이 간격을 둠(CBD 1초 이상). 원본은 `data/raw/`(git 제외)에 두고 URL·수집일·SHA-256을 `data/raw-manifest.json`에 기록함
  2. `data/version.json`(레귤레이션·시즌·동시 등장 시즌·수집일·dataVersion), `pokemon.json`, `sets.json`, `cooccurrence.json`, `dictionary.json`, `teams.json` 생성, 화면용 합계 3MB 이하(HR-01)
  3. 포켓몬·기술·지닌물건·특성·성격 한국어 이름 누락은 리포트로 출력하고 Vitest 데이터 검사가 실패함(FR-12-04). 수동 매핑표는 `mapping/manual.json`
  4. 정규화 함수(이름 변환, 세트 구성, 순위 가중 동시 등장)는 고정 입력 Vitest로 검증함
  5. typecheck·lint·test·build 통과

| Step | 상태 | 담당 모델 | 역할 | 작업 | 비고 |
| :---: | :---: | :--- | :--- | :--- | :--- |
| 1 | `🔄 IN_PROGRESS` | Gemini 4 Hydrogen·Gemini 3.8 Flash (대체: Claude Sonnet) | Maker | 수집 CLI·정규화·매핑표 | 실제 수행: Claude Opus(PM, 같은 세션). 허용: `scripts/data/**`, `mapping/**`, `data/**`, `public/sprites/**`, `tests/**`, `tsconfig.json`, `package.json`, 루트 운영 문서 |
| 2 | `⏳ WAITING` | Claude Opus | Reviewer | 정적 리뷰·검사, 산출물 | |
| 3 | `⏳ WAITING` | Claude Opus | PM 마감 | 병합·문서 마감 | |

### 📌 중단 체크포인트

- 없음

### 🗂️ 예약 Run 요약 (자동 착수 안 함)

| Run | WBS | 내용 | 계획 담당 | 리뷰 |
| :--- | :--- | :--- | :--- | :--- |
| `r3-candidates` | 6.1 | 타입 상성·특성 보정, 약점 분석, 역할 판정, 후보 점수(0.6/0.3/0.1, N=15) | Opus(PM) | Argon |
| `r4-recommend-api` | 6.2·6.3 | Pages Function, 요청 제한·캐시, Gemini 구조화 출력, V-01~V-08 검증, 세트 배정, 대체 응답 | Neon·Opus | Argon |
| `r5-ui` | 7.1~7.3 | 검색·선택, 진행·결과 카드·세트, 약점표, 소개·출처, PWA 캐시·오프라인 | Sonnet·Hydrogen | PM |
| `r6-integration` | 8.x·9.x | 통합 리뷰, 대표 입력 30건, 배포 준비 | Opus | Argon |

### ✅ 직전 완료 Run

#### ✅ Run: `r1-foundation` *(WBS 4.1·4.2)* — 2026-12-13 마감

- **브랜치**: `run/4-foundation` · Base `4bb6e3f3cd5b96f0aa0ec4ef97f6e19f2efaacb8` · Target `bff0bb5faa18e9666b0d49e49e13591f9a85fa35` · 산출물 `1ae9bfc` · `main` 병합 `763c27c`
- **결과**: 협업 파일 이식(AGENTS·CLAUDE·GEMINI, rules 3종, skills 4종 + `.claude/skills` 동기화, 스키마 2종·검증 스크립트), Next.js 14.2 정적 export·Tailwind 토큰·Vitest(기본 node, 컴포넌트는 jsdom 지정)·PWA(manifest·아이콘·최소 서비스 워커), 푸터 출처·비공식 표기, `config/scoring.json`
- **검증**: typecheck·lint·Vitest(4파일 6건)·build 통과(Target, `main` 병합 후 모두)
- **리뷰**: `artifacts/r1-foundation/iteration-01/` — Claude Opus 자체 리뷰(같은 세션), P3 1건(서비스 워커가 `_next/static`을 캐시하지 않아 오프라인 앱 셸 불완전 → R5에서 처리), P4 1건(`next@14.2.35` 감사 경고, 정적 export라 해당 없음)

| Step | 상태 | 담당 모델 | 역할 | 비고 |
| :---: | :---: | :--- | :--- | :--- |
| 1 | `✅ DONE (SHA: bff0bb5)` | Gemini 4 Hydrogen | Maker | 실제 수행: Claude Opus(PM, 같은 세션) |
| 2 | `✅ DONE (SHA: 1ae9bfc)` | Claude Opus | Reviewer | PM 기본 리뷰 |
| 3 | `✅ DONE (main 763c27c)` | Claude Opus | PM 마감 | |
