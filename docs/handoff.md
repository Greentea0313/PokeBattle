# 인수인계 문서 (handoff.md)

## 🎯 작업 배분표

> - **실행 절차**: `"인수인계 문서를 확인해"` 처리는 `.agents/skills/handoff/SKILL.md`를 따름. 역할·대체 순서는 `.agents/rules/collaboration.md` §1.
> - **이 파일 범위**: 활성 Run, 중단 체크포인트, 예약 Run 요약, 직전 완료 Run 1개만 둠. 마감한 Run의 이전 기록은 `docs/archive/handoff-archive.md` 맨 위로 옮김.
> - **실제 수행자 표기**: 2026-12-13부터 MVP 구현은 사용자 지시로 Claude Opus(PM) 한 세션이 Maker·Reviewer를 함께 수행함. 각 행 비고에 실제 수행 모델을 적고, 계획상 교차 리뷰(Argon)가 필요한 Run은 별도 후속 행으로 남김.

### 🚦 활성 Run

#### 🔍 Run: `argon-cross-review` *(WBS 8.3: R3·R4 PM 구현분 교차 리뷰)* — 2026-12-13

- **목표**: PM(Claude Opus)이 구현한 R3(후보 계산·타입 상성·약점 분석·역할 판정)와 R4(추천 API·프롬프트·검증 규칙 V-01~V-08·대체 응답)를 읽기 전용으로 교차 정적 리뷰하고, 검사 4종 재실행 및 스키마 유효 산출물 작성
- **브랜치**: `run/8.3-argon-cross-review` · Base `377f5dd2a025c5775c039cc3e615788cdeb32260` · Target `bac624b120238dd4a9cbf0faa154354f40a22bdf`(1회차) → `0670589e1f21857af9ed70daa82b7949920c3288`(2회차, Base `e04a22e`)
- **근거**: SW-03 FR-02~05·FR-08·FR-13·PR-03·PR-04·CR-06·CR-08, SW-04 표 2-3·그림 2-3·2-4·2-8·2-9·2-15, `.agents/rules/collaboration.md`
- **수용 기준**: 제품 소스 무수정, 보안·금지 사항 감사(키·외부 호출·`lib/core` 순수성), `review.json`·`test.json` 스키마 검증 통과, P1·P2 발견 시 PM에게 다음 iteration Maker 등록 인계
- **산출물**: `artifacts/argon-cross-review/iteration-01/review.json`, `artifacts/argon-cross-review/iteration-01/test.json`, `docs/reviews/2026-12-13_argon-cross-review.md`
- **결과 요약**: P1 0건, **P2 3건**(`AR-P2-1` V-07 대문자 한국어 9종 오탐, `AR-P2-2` Gemini `thought` 파트 미제외·`thinkingConfig` 미설정, `AR-P2-3` 프롬프트–V-07/V-01 계약 불일치), P3 6건(점수·역할 규칙 PM 결정 3건 포함), P4 2건. 검사 4종(typecheck·lint·Vitest 23파일 102건·build) 통과, 실호출은 `skipped`

**PM 결정 (2026-12-13, Claude Opus, `collaboration.md` §3)**

- `AR-P2-3` V-07 범위: 팀원 `reason`은 **본인 배정 세트 + 입력 포켓몬의 배정 세트** 이름을 허용함(프롬프트 규칙 3 "입력 포켓몬과의 궁합"과 일치). 프롬프트에 `opponent` 30자·`lead` 120자 제한을 넣고 `threats[].opponent`에도 `unmark()` 적용
- `AR-P3-1`: V-07은 1순위가 아니라 **배정된 세트**만 허용함(카드와 설명 일치 우선)
- `AR-P3-2` 역할 보정(FR-03-07): 역할 중복 −1, 비중복 +0.5, **입력이 한쪽 성향(물리만·특수만)일 때만** 반대 성향 후보 +0.5(범위 −1~+1). 균형·혼합 입력에는 성향 가산 없음. 가중치(α 0.6·β 0.3·γ 0.1)는 그대로
- `AR-P3-3` 혼합 입력: 입력 포켓몬마다 동시 등장 값을 후보 전체 최댓값으로 **먼저 정규화한 뒤 평균**함. 대체 응답의 동료 문구는 정규화 값이 가장 큰 입력을 근거로 쓰고, 동시 등장 0인 보충 후보에는 동료 문구를 넣지 않음
- `AR-P3-6`: `LEAD_TOOLS`에서 `Taunt` 제외(선봉 = 설치기·속이다·기합의띠). `Taunt`는 변화기 수 계산에만 남음
- `AR-P3-4`: 기준은 SW-03 FR-05-01(충돌 시 전체 대체 응답) 유지, SW-04 표 2-6 문구를 이에 맞춤. 백트래킹 배정은 후속 후보로 미룸
- `AR-P3-5`·`AR-P4-1`·`AR-P4-2`: 저위험이라 2회차에 함께 정리함

| Step | 상태 | 담당 모델 | 역할 | 비고 |
| :---: | :---: | :--- | :--- | :--- |
| 1 | `✅ DONE (SHA: 2489e98)` | ~~Gemini 4 Argon~~ ➡️ Gemini 4 Neon | Reviewer | 사용자 지시로 Argon 역할 대체 수행(제품 소스 무수정) |
| 2 | `✅ DONE (결정·2회차 등록)` | Claude Opus | PM 마감 | 위 PM 결정 기록, P2 미해소로 병합 보류 → 2회차 등록 |
| 3 | `✅ DONE (SHA: 0670589e1f21857af9ed70daa82b7949920c3288)` | ~~Claude Opus~~ ➡️ Gemini 4 Neon | Maker(2회차) | 대체 모델(Neon)로 2회차 수용 기준 6건 수행 완료 |
| 4 | `✅ DONE (SHA: a5eb75a)` | ~~Gemini 4 Argon~~ ➡️ Claude Opus | Reviewer(2회차) | Argon 대체 순서(Opus)로 수행. 2회차 Maker(Neon)와 다른 모델이 리뷰함. P1·P2 0건, P3 1건·P4 3건 |
| 5 | `🔄 IN_PROGRESS (main 병합 8f419ff)` | Claude Opus | PM 마감 | `main` `--no-ff` 병합, `progress`·`changelog`·직전 완료 Run 정리. 남은 P3·P4는 후속 후보로 기록 |

**2회차 수용 기준** (Base `e04a22e`, 브랜치 `run/8.3-argon-cross-review` 이어서 사용)

1. `AR-P2-1`: V-07 사전이 대문자 포함 한국어 명칭 9종을 찾음. 9종 회귀 테스트 추가
2. `AR-P2-2`: `thought: true` 파트 제외, `generationConfig`에 `thinkingConfig`(사고 예산 최소)·`maxOutputTokens` 지정. 단위 테스트로 사고 파트 섞인 응답 파싱 확인(실호출은 키 등록 전까지 `skipped`)
3. `AR-P2-3`·`AR-P3-1`: 위 PM 결정대로 V-07 허용 범위·프롬프트 제한·`opponent` 표기 제거. 입력 포켓몬 기술을 언급한 팀원 문장이 남는지, 배정 밖 1순위 아이템 문장이 지워지는지 테스트
4. `AR-P3-2`·`AR-P3-3`·`AR-P3-6`: 위 규칙대로 점수·역할·대체 문구 수정. 고정 데이터 단위 테스트로 결정론(FR-03-05)과 새 규칙 확인
5. `AR-P3-5`(빨강 경고 우선 정렬), `AR-P4-1`·`AR-P4-2` 정리, SW-04 표 2-6 문구 정합화
6. typecheck·lint·Vitest·build 통과, `git diff --check` 통과, Target SHA를 이 블록과 Step 3 행에 기록

#### 📝 argon-cross-review Maker 완료 기록 (2회차)

- **Target SHA**: `0670589e1f21857af9ed70daa82b7949920c3288` (Base `e04a22e`, 브랜치 `run/8.3-argon-cross-review`)
- **바뀐 파일 (14건)**: `functions/lib/{validator,prompt,gemini,candidates,fallback}.ts`, `lib/core/{roles,weakness,typeChart}.ts`, 테스트 5파일(`validator`, `recommend`, `candidates`, `roles`, `weakness`), `docs/spec/SW-04_소프트웨어상세설계서.md`
- **반영 내용**: `AR-P2-1`(V-07 `info.ko` 소문자화 + 대문자 9종 테스트), `AR-P2-2`(`thought: true` 제외·`thinkingBudget: 0`·`maxOutputTokens: 2048` + 사고 파트 테스트), `AR-P2-3`·`AR-P3-1`(팀원 V-07 배정 세트+입력 배정 세트 허용·입력 본인은 본인 배정 세트 유지·`opponent`/`lead` 제한 프롬프트 반영·`opponent` `unmark()`), `AR-P3-2`(역할 중복 −1·비중복 +0.5·편중 입력 반대 성향 +0.5), `AR-P3-3`(입력별 최댓값 정규화 평균·`bestPartner`·`coScore === 0` 동료 문구 제거), `AR-P3-6`(`Taunt` 제외), `AR-P3-5`(빨강 경고 우선), `AR-P4-1`·`AR-P4-2`·SW-04 표 2-6 정합화
- **결정·가정**: `coScore === 0`이면서 보완 약점도 없는 대체 후보가 1문장만 남지 않도록 비동료 일반 문구(`싱글 배틀에서 자주 쓰이는 포켓몬이에요.`)로 2문장 하한 보장. 입력 포켓몬 2마리 시 입력 본인 `reason`은 기존 `validator.test.ts` V-07 기대와 일치하도록 본인 배정 세트만 허용함
- **검증 결과**: `npm run typecheck`(exit 0), `npm run lint`(경고·오류 0), `npm test`(23파일 109건 통과), `npm run build`(정적 export + 세트 342건 통과), `git diff --check`(exit 0). 실제 Gemini 호출은 키 미등록으로 미실행
- **남은 일**: Step 5 PM 마감(`main` `--no-ff` 병합)

#### 📝 argon-cross-review Reviewer 완료 기록 (2회차, Claude Opus)

- **범위**: Base `e04a22e` ↔ Target `0670589`. Target이 HEAD의 조상이고 Target 이후 제품 소스 변경 없음을 확인함
- **판정**: 1회차 P2 3건(`AR-P2-1`~`3`)과 PM 결정 항목(`AR-P3-1`·`2`·`3`·`5`·`6`, `AR-P4-1`·`2`, SW-04 표 2-6) 모두 반영 확인. **P1·P2 0건**
- **남은 지적**: P3 `AR2-P3-1`(`thinkingBudget: 0` 수용 여부·`maxOutputTokens` 2048 상한 미검증 → 첫 실호출 때 확인, 4096 상향 또는 설정값화 권고), P4 `AR2-P4-1`(조건부 단언 테스트), `AR2-P4-2`(`none` 성향 입력 시 FR-03-07 가산 생략), `AR2-P4-3`(프롬프트 "1순위 세트"와 V-07 "배정 세트" 차이, 운영 로그 관찰)
- **검사**: typecheck·lint·Vitest(23파일 109건)·build·`git diff --check` 통과. 실제 Gemini 호출 `skipped`(키 미등록)
- **산출물**: `artifacts/argon-cross-review/iteration-02/{review,test}.json` 스키마 검증 통과, 커밋 `a5eb75a`

### 📌 중단 체크포인트

- 없음

### 🗂️ 예약 Run 요약 (자동 착수 안 함)

| Run | WBS | 내용 | 계획 담당 | 리뷰 |
| :--- | :--- | :--- | :--- | :--- |
| `r8-ops` | 9.x | 장애 알림(Discord, FR-13-02), KV 쓰기 한도 대책(R4-P4-2), 용어 도움말(FR-09), 설치 안내(FR-11-04), SW 캐시 버전 자동화 | Opus | Argon |

### ✅ 직전 완료 Run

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
