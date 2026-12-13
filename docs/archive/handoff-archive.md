# 인수인계 기록 보관 (handoff-archive.md)

> 마감한 Run 기록. 최신이 맨 위.

#### ✅ Run: `argon-cross-review` *(WBS 8.3: R3·R4 PM 구현분 교차 리뷰)* — 2026-12-13 마감

- **브랜치**: `run/8.3-argon-cross-review` · Base `377f5dd` · Target `bac624b`(1회차 리뷰) → `0670589`(2회차 수정, Base `e04a22e`) · 산출물 `2489e98`·`a5eb75a` · `main` 병합 `8f419ff`
- **결과**: 1회차 P2 3건(V-07 대문자 명칭, Gemini 사고 파트, 프롬프트–V-07 계약) 수정. PM 결정대로 역할 보정(중복 −1·비중복 +0.5·편중 입력 반대 성향 +0.5), 입력별 동시 등장 정규화, `Taunt` 선봉 제외, V-07 배정 세트 기준, 빨강 경고 우선 정렬 반영. SW-04 표 2-6 정합화
- **검증**: `main`에서 typecheck·lint·Vitest(23파일 109건)·build 통과. 실제 Gemini 호출 미실행(키 미등록)
- **후속 후보**: `AR2-P3-1`(`thinkingBudget: 0`·출력 2048토큰 실호출 확인, 4096 상향 검토), `AR2-P4-1`~`3`, `AR-P3-4`(세트 백트래킹 배정), R7 P4 2건

| Step | 상태 | 담당 모델 | 역할 | 비고 |
| :---: | :---: | :--- | :--- | :--- |
| 1 | `✅ DONE (SHA: 2489e98)` | ~~Gemini 4 Argon~~ ➡️ Gemini 4 Neon | Reviewer | 1회차 교차 리뷰 |
| 2 | `✅ DONE` | Claude Opus | PM 결정 | 점수·역할·V-07 규칙 결정, 2회차 등록 |
| 3 | `✅ DONE (SHA: 0670589)` | ~~Claude Opus~~ ➡️ Gemini 4 Neon | Maker(2회차) | |
| 4 | `✅ DONE (SHA: a5eb75a)` | ~~Gemini 4 Argon~~ ➡️ Claude Opus | Reviewer(2회차) | P1·P2 0건 |
| 5 | `✅ DONE (main 8f419ff)` | Claude Opus | PM 마감 | |

#### ✅ Run: `r7-sets` *(WBS 7.2 후속: SCR-04)* — 2026-12-13 마감

- **브랜치**: `run/7.2-sets` · Base `43628cf` · Target `37e6453`(1회차) → `d8aaef007ee32e7aa3714e95bb01f82f13cedb50`(2회차) · 산출물 `e66d971` · `main` 병합 `13371c0`
- **결과**: 카드의 [추천 세트] — 특성 → 성격(↑↓) → 능력 포인트 방향 → 지닌물건 → 기술 4개(타입 배지), 항목별 사용률 막대, 배정 세트 우선·2~3위 대안 세트(팀 지닌물건 겹침 확인), 체크 목록(데이터 버전·입력 조합별 localStorage), 데이터 부족·없음 안내. 세트 파일은 빌드 전에 `public/data/sets/`로 생성(git 제외), 서비스 워커가 캐시. 대체 응답 문구 SW-03 원문 복원. API 팀원에 배정 지닌물건 추가
- **검증**: typecheck·lint·Vitest(23파일 102건)·build, 로컬 실행으로 세트 패널 확인(375px 넘침 없음)
- **리뷰**: 1회차 P3 2건(세트 이름 오해 소지, 대안 세트 지닌물건 겹침 미확인) → 2회차 수정 완료, 남은 P4 2건(SW 데이터 캐시 정리, 선언 파일 수동 관리)

| Step | 상태 | 담당 모델 | 역할 | 비고 |
| :---: | :---: | :--- | :--- | :--- |
| 1 | `✅ DONE (SHA: d8aaef0)` | Claude Sonnet | Maker | 실제 수행: Claude Opus(같은 세션) |
| 2 | `✅ DONE (SHA: e66d971)` | Claude Opus | Reviewer | |
| 3 | `✅ DONE (main 13371c0)` | Claude Opus | PM 마감 | |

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

#### ✅ Run: `r5-ui` *(WBS 7.1~7.4, MVP 범위)* — 2026-12-13 마감

- **브랜치**: `run/7-ui` · Base `65e193a` · Target `a097f9e9d5cd81880ea44d7902d7091be6a2e256` · 산출물 `829624c` · `main` 병합 `ac58b4e`
- **결과**: SCR-01 검색(부분 일치·초성·8개·키보드)·칩 2개·인기 목록과 타입 필터, SCR-02 진행 표시(15초·3초 간격·429 대기), SCR-03 결과(데이터 배지·대체 응답 배너·카드 6장·근거 펼치기·상세 전술·약점표), SCR-05 소개·출처, SCR-06 오프라인 안내, 서비스 워커 캐시·새 버전 알림. API 팀원에 배정 세트 특성 추가
- **범위 밖(후속)**: SCR-04 세트 상세·체크 목록(FR-07), 용어 도움말(FR-09), 설치 안내(FR-11-04)
- **검증**: typecheck·lint·Vitest(17파일 85건)·build, wrangler 로컬 실행으로 검색→추천(대체 응답)→약점표·소개(375px) 직접 확인. **서비스 워커 등록은 내장 브라우저에서 거부돼 미확인**
- **리뷰**: `artifacts/r5-ui/iteration-01/` — P3 3건(SW 미확인, 대체 응답 문구가 SW-03과 다름(세트 미표시), `next dev`에서는 API 없음), P4 2건

| Step | 상태 | 담당 모델 | 역할 | 비고 |
| :---: | :---: | :--- | :--- | :--- |
| 1 | `✅ DONE (SHA: a097f9e)` | Claude Sonnet | Maker | 실제 수행: Claude Opus(같은 세션) |
| 2 | `✅ DONE (SHA: 829624c)` | Claude Opus | Reviewer | |
| 3 | `✅ DONE (main ac58b4e)` | Claude Opus | PM 마감 | |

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
