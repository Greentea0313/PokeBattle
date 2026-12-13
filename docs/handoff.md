# 인수인계 문서 (handoff.md)

## 🎯 작업 배분표

> - **실행 절차**: `"인수인계 문서를 확인해"` 처리는 `.agents/skills/handoff/SKILL.md`를 따름. 역할·대체 순서는 `.agents/rules/collaboration.md` §1.
> - **이 파일 범위**: 활성 Run, 중단 체크포인트, 예약 Run 요약, 직전 완료 Run 1개만 둠. 마감한 Run의 이전 기록은 `docs/archive/handoff-archive.md` 맨 위로 옮김.
> - **실제 수행자 표기**: 2026-12-13부터 MVP 구현은 사용자 지시로 Claude Opus(PM) 한 세션이 Maker·Reviewer를 함께 수행함. 각 행 비고에 실제 수행 모델을 적고, 계획상 교차 리뷰(Argon)가 필요한 Run은 별도 후속 행으로 남김.

### 🚦 활성 Run

#### 🚀 Run: `r8-ops` *(WBS 9.x: 운영·편의 권장 기능 및 KV·SW 개선)* — 2026-12-13

- **목표**: Discord 장애 알림(FR-13-02), KV 쓰기 한도 대책(R4-P4-2), 용어 도움말(FR-09), 설치 안내(FR-11-04), SW 캐시 버전 자동화, `AR2-P3-1` 설정화·출력 상한 상향(4096) 구현
- **브랜치**: `run/9-ops` · Base `1c2f753599c24c72bef5bb04e46270bbb83b2c06` · Target `1333f0ba89a0b76b823c83220fd0438230701919`
- **근거**: SW-03 FR-09·FR-11-03·FR-11-04·FR-13-02·IF-07·CR-03·CR-08, SW-04 표 2-3·그림 2-9·2-10·2-16·표 2-7
- **수용 기준**:
  1. `AlertNotifier`: 5분 내 Gemini 5회 연속 실패 시 `DISCORD_WEBHOOK_URL`로 알림 전송, 30분 재알림 방지, 웹훅 실패 시 추천 무영향, 정상 요청 시 KV 쓰기 0
  2. KV 쓰기 절감: 요청 제한 분·일 카운터를 단일 KV 키로 통합(쓰기 50% 절감), KV 장애 시 인스턴스 메모리 제한으로 폴백 및 `OpsEvent` 기록
  3. `AR2-P3-1`·`AR2-P4-1`: `GEMINI_MAX_OUTPUT_TOKENS` 기본 4096 상향 및 `GEMINI_THINKING_BUDGET`·`GEMINI_MAX_OUTPUT_TOKENS` 환경 변수 지원, `candidates.test.ts` 단언 보강
  4. 용어 도움말(`data/glossary.json` + `GlossaryTooltip`): 성격·특성·능력 포인트·역할·타입 배율에 `?` 도움말(성격 오름/내림·특성 한 줄 효과 포함), 키보드·바깥 클릭 닫기
  5. 설치 안내(`InstallPrompt`): 첫 추천 결과 화면에서만 표시, `beforeinstallprompt` `[설치]` 및 iOS Safari 안내, 닫기 시 7일 숨김, `standalone`·`appinstalled` 숨김
  6. SW 캐시 버전 자동화: `publish.mjs`가 `data/version.json`·`package.json`·본문 해시로 `public/sw.js` `VERSION` 결정론적 갱신(재빌드 시 diff 없음)
  7. typecheck·lint·Vitest·build·`git diff --check` 통과

| Step | 상태 | 담당 모델 | 역할 | 비고 |
| :---: | :---: | :--- | :--- | :--- |
| 1 | `✅ DONE (SHA: 1333f0ba89a0b76b823c83220fd0438230701919)` | ~~Claude Opus~~ ➡️ Gemini 4 Neon | Maker | 사용자 지시("진행하도록 해")로 대체 수행 완료 |
| 2 | `✅ DONE (SHA: 2e2b6d3)` | ~~Claude Opus~~ ➡️ Gemini 4 Neon | Reviewer | 사용자 지시로 같은 세션 자체 리뷰 수행(P1·P2 0건, P3 3·P4 2) |
| 3 | `🔄 IN_PROGRESS (main 병합 78efdad)` | ~~Claude Opus~~ ➡️ Gemini 4 Neon | PM 마감 | `main` 병합 완료, `main` 검사 4종 재실행 및 문서 마감 진행 중 |

#### 📝 r8-ops Maker 완료 기록

- **Target SHA**: `1333f0ba89a0b76b823c83220fd0438230701919` (Base `1c2f753599c24c72bef5bb04e46270bbb83b2c06`, 브랜치 `run/9-ops`)
- **바뀐 파일 (28건)**: `functions/lib/{alert,rateLimit,gemini,ops,recommend}.ts`, `functions/api/recommend.ts`, `data/glossary.json`, `components/{GlossaryTooltip,InstallPrompt,HomeApp,MemberCard,SetPanel,WeaknessTable}.tsx`, `lib/client/installPrompt.ts`, `scripts/data/publish.{mjs,d.mts}`, `public/sw.js`, `wrangler.toml`, `.dev.vars.example`, `README.md`, 테스트 8파일
- **반영 내용**: Discord 5분 내 5회 연속 실패 알림(30분 쿨다운·`waitUntil` 지원·정상 시 KV 쓰기 0), 요청 제한 단일 KV 키(`rl:<client>:<day>`) 통합(쓰기 50% 절감) 및 KV 오류 시 인스턴스 메모리 제한 폴백·`kvFallback` 로그, `GEMINI_MAX_OUTPUT_TOKENS` 기본 4096 상향 및 `GEMINI_THINKING_BUDGET`·`GEMINI_MAX_OUTPUT_TOKENS` 환경 변수 지원, `data/glossary.json` 기반 용어 도움말 5종(성격 동적 오름/내림·특성 70여 종 한 줄 효과), 첫 추천 결과 이후 `InstallPrompt`(7일 닫기·iOS Safari 안내), `publish.mjs`의 결정론적 `public/sw.js` 캐시 버전 자동화
- **검증 결과**: `npm run typecheck`(exit 0), `npm run lint`(0 경고·오류), `npm test`(27파일 123건 통과), `npm run build`(정적 export + 세트 342건 + SW 버전 멱등성 통과), `wrangler pages functions build`(통과), `git diff --check`(exit 0). 실제 Gemini·Discord 웹훅 호출은 키·웹훅 미등록으로 모킹 테스트만 실행
- **남은 일**: Step 2 Reviewer(Claude Opus 또는 Argon) 정적 리뷰·`artifacts/r8-ops/iteration-01/` 작성 후 Step 3 PM 마감(`main` 병합)

### 📌 중단 체크포인트

- 없음

### 🗂️ 예약 Run 요약 (자동 착수 안 함)

- 없음

### ✅ 직전 완료 Run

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
