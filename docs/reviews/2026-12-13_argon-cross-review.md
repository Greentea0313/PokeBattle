# R3·R4 PM 구현분 교차 리뷰 보고서 (`argon-cross-review`)

- **작성일**: 2026-12-13
- **Run ID**: `argon-cross-review` (WBS 8.3, iteration 1)
- **수행 모델**: ~~Gemini 4 Argon~~ ➡️ Gemini 4 Neon (사용자 지시로 Argon 역할 대체 수행; 제품 소스 무수정)
- **검토 범위**: Base `377f5dd2a025c5775c039cc3e615788cdeb32260` → Target `bac624b120238dd4a9cbf0faa154354f40a22bdf` (R3 `lib/core/`·`functions/lib/candidates.ts` 및 R4 `functions/api/recommend.ts`·`functions/lib/*`·`wrangler.toml` + R5/R7 후속 반영 포함)
- **근거 문서**: `docs/spec/SW-03_소프트웨어요구분석서.md`, `docs/spec/SW-04_소프트웨어상세설계서.md`, `.agents/rules/collaboration.md`
- **기계 판독 산출물**:
  - `artifacts/argon-cross-review/iteration-01/review.json`
  - `artifacts/argon-cross-review/iteration-01/test.json`

## 1. 총평 및 경계·보안 감사

- **치명(P1) 결함**: 0건
- **중요(P2) 결함**: 3건 (`AR-P2-1` V-07 대문자 한국어 명칭 조회 누락, `AR-P2-2` Gemini `thought` 파트 미제외 및 `thinkingConfig` 미설정, `AR-P2-3` 프롬프트–V-07/V-01 계약 불일치)
- **보통(P3) 지적**: 6건 (`AR-P3-1`~`AR-P3-6`)
- **선택(P4) 지적**: 2건 (`AR-P4-1`~`AR-P4-2`)
- **보안·금지 사항 감사(CR-06·CR-08·FR-04-08·FR-13-03)**: 통과
  - 코드·설정·문서·로그·클라이언트 번들에 Gemini API 키 노출 없음. `callGemini`는 `x-goog-api-key` 헤더로만 키 전달.
  - `OpsLogger`는 IP·키·프롬프트 원문을 기록하지 않으며 `inputs`·`outcome`·`gemini`·`failedRules`·`removedSentences`·`ms`만 출력.
  - `lib/core/` 전 파일이 DOM·Node 전용 API 없이 순수 모듈로 유지됨.
  - 브라우저(`app/`, `components/`, `lib/client/`)에서 CBD·pokedb·PokeAPI·Gemini 직접 호출 없음(출처 링크만 존재).
  - 18×18 타입 상성표(`lib/core/typeChart.ts`)는 324개 쌍 모두 표준 상성표와 일치함.

## 2. 정적 리뷰 지적 목록

| ID | 등급 | 위치 | 요약 | 조치 구분 |
| :--- | :---: | :--- | :--- | :--- |
| `AR-P2-1` | P2 | `functions/lib/validator.ts:98` | `exact` 사전에 `info.ko`를 소문자화하지 않아 대문자 포함 공식 명칭 9종(`HP회복`, `한카리아스나이트Z`, `리자몽나이트X/Y`, `루카리오나이트Z`, `앱솔나이트Z`, `라이츄나이트Y`, `DD래리어트`, `G의힘`)이 `「」` 검증에서 무조건 `null`(환각 오탐) 처리됨 | 즉시 수정 필요 |
| `AR-P2-2` | P2 | `functions/lib/gemini.ts:39` | `parts`에서 `part.thought === true`를 제외하지 않고 이어 붙여 사고 파트 포함 시 JSON 파싱(`V-01`) 실패 위험. `generationConfig`에 `thinkingConfig`·`maxOutputTokens` 미지정으로 8초 제한(`PR-03`) 초과 위험. 실호출 미확인(`R4-P2-1` 재확인) | 즉시 수정·실호출 확인 필요 |
| `AR-P2-3` | P2 | `functions/lib/prompt.ts:35` | 프롬프트 규칙 3(입력 포켓몬과의 궁합 설명)·규칙 5(`「」` 표기)와 달리 `validator.ts:186`은 각 팀원 `reason`을 본인 세트만으로 검사해 입력 포켓몬 기술·특성 언급 문장을 삭제·거절함. `opponent`(30자)·`lead`(120자) 제한도 프롬프트에 누락됐고 `threats[].opponent`에 `unmark()` 미적용 | 즉시 수정 필요 |
| `AR-P3-1` | P3 | `functions/lib/validator.ts:144` | `allowedNames()`가 `rank === 1`과 배정 `rank`를 모두 허용해, 지닌물건 충돌로 2~3순위 세트가 배정돼도(다중 세트 341종 중 261종이 1·2순위 아이템 상이) 1순위 아이템을 언급한 설명이 통과해 카드·세트 불일치 발생 | 후속 수정 권고 |
| `AR-P3-2` | P3 | `functions/lib/candidates.ts:96` | 역할이 겹치지 않는 후보의 `roleAdjustment`가 이미 `+1`이라 `Math.min(1, roleAdjustment + 0.5)`가 무효화됨(FR-03-07 미작동). 물리+특수 2마리 균형 입력에서도 양쪽 모두에 가산됨 | PM 결정 필요(점수 규칙) |
| `AR-P3-3` | P3 | `functions/lib/candidates.ts:79` | 인기+비인기 2마리 혼합 입력 시 pokedb 비율(최대 약 0.29)과 CBD 동료 점수(최대 1.0)를 정규화 없이 평균해 비인기 쪽 가중이 약 3.5배 과대됨. `fallback.ts:40-42`도 `partner = inputIds[0]` 고정으로 오귀속·`coScore === 0` 보충 후보 문구 부정확 | PM 결정 필요(점수 규칙) + 문구 보완 |
| `AR-P3-4` | P3 | `functions/lib/sets.ts:24` | 탐욕 순서 배정으로 해결 가능한 아이템 충돌에서 불필요한 `V-06` 거절 발생 가능(6마리×최대 3세트 백트래킹으로 해소 가능). SW-04 표 2-6(충돌 팀원 교체)과 SW-03 FR-05-01(전체 대체 응답) 문구 차이 존재 | 후속 개선·문서 정합화 |
| `AR-P3-5` | P3 | `lib/core/weakness.ts:77` | `warnings` 정렬이 `highlight === 'red'`(일관성 뚫림)를 `'yellow'`보다 우선하지 않아 4배 약점 2마리+반감 2마리(`yellow`, 38점)가 2배 약점 3마리+반감 0마리(`red`, 30점)를 앞질러 상위 3개에서 밀릴 수 있음 | 후속 수정 권고 |
| `AR-P3-6` | P3 | `lib/core/roles.ts:7` | 기존 `R3-P3-1` 재확인: `LEAD_TOOLS`의 `Taunt`로 스냅샷 342종 중 112종(33%)이 선봉으로 분류돼 역할 보정(γ=0.1) 변별력 저하 | PM 결정 필요(역할 규칙) |
| `AR-P4-1` | P4 | `lib/core/typeChart.ts:2` | 미사용 값 임포트 `TYPES` 존재 | 선택 정리 |
| `AR-P4-2` | P4 | `functions/lib/fallback.ts:72` | `teamSummary()`가 배정 `setRank` 대신 항상 `sets[0]` 특성 사용(현재 M8 스냅샷은 전 순위 특성 동일하나 향후 분화 시 불일치 가능) | 선택 정리 |

## 3. 기존 PM 자체 리뷰 항목 대조

- **`R3-P3-1`** (선봉 33% 과다 분류): 미해소 → `AR-P3-6`로 재확인(점수 규칙 변경이므로 PM 결정 후 수정).
- **`R3-P3-2`** (데이터 부족 근거 문구): R4·R5에서 배너·카드 보완됐으나, `fallback.ts:40-42`의 2마리 혼합 입력·`coScore === 0` 문구 한계 잔존 → `AR-P3-3`에 반영.
- **`R3-P4-1`** (복수 메가 허용): 설계상 유지 타당.
- **`R4-P2-1`** (실제 Gemini 호출 미확인): 키 미등록으로 여전히 미확인 → `AR-P2-2`로 확장(사고 파트·`thinkingConfig` 리스크 추가).
- **`R4-P3-1`** (4자 미만 무표시 V-07 미검사): 기존 위험 수용 유지, 운영 로그 모니터링 권고.
- **`R4-P3-3`, `R4-P3-4`, `R4-P4-1`, `R4-P4-2`** (KV 바인딩·Discord 알림·Salt·KV 쓰기 한도): 배포 설정 및 예약 Run `r8-ops` 추적 유지.

## 4. 동적 검사 재실행 결과 (Target `bac624b`)

- `npm run typecheck`: 통과 (exit 0)
- `npm run lint`: 통과 (경고·오류 0건, exit 0)
- `npm test`: 통과 (23파일 102건, exit 0)
- `npm run build`: 통과 (정적 export + 세트 파일 342건 생성, exit 0)
- 실제 Gemini API 호출: `skipped` (`GEMINI_API_KEY` 미등록 환경)

## 5. PM 인계 및 결정 필요 사항

- **필수 수정(P2 3건)**: `AR-P2-1`, `AR-P2-2`, `AR-P2-3` 수정 후 Vitest 회귀 테스트 보강 필요(본 리뷰는 Argon 역할 대체이므로 제품 소스 미수정).
- **PM 설계 결정 필요(`collaboration.md` §3)**:
  1. `AR-P3-2`(FR-03-07 물리/특수 보정 스케일), `AR-P3-3`(혼합 입력 정규화), `AR-P3-6`(`Taunt` 선봉 제외 여부)의 점수·역할 규칙 변경 승인 여부.
  2. `AR-P2-3`의 V-07 팀원 `reason` 허용 범위(입력 포켓몬 세트 포함 허용 vs 프롬프트에서 본인 세트만 언급 강제).
  3. `AR-P3-4`의 SW-04 표 2-6 문구 정합화(전체 대체 응답 기준 유지 여부).

## 6. PM 판정과 결정 (2026-12-13, Claude Opus)

- **판정**: 재검토. P2 3건이 남아 병합을 보류하고 2회차 Maker를 등록함(`docs/handoff.md` Step 3).
- **V-07 허용 범위(`AR-P2-3`)**: 팀원 설명은 본인 배정 세트와 입력 포켓몬 배정 세트의 이름을 허용함. 프롬프트에 `opponent`·`lead` 글자 수 제한을 넣고 `opponent`에도 표기 제거를 적용함.
- **배정 세트 기준(`AR-P3-1`)**: 1순위가 아니라 실제 배정된 세트만 허용함.
- **역할 보정(`AR-P3-2`)**: 역할 중복 −1, 비중복 +0.5, 입력이 한쪽 공격 성향일 때만 반대 성향 후보 +0.5(범위 −1~+1).
- **혼합 입력(`AR-P3-3`)**: 입력별 동시 등장 값을 먼저 정규화한 뒤 평균함. 대체 응답 동료 문구 근거도 이에 맞춤.
- **선봉 판정(`AR-P3-6`)**: `Taunt`를 선봉 도구에서 제외함.
- **아이템 충돌(`AR-P3-4`)**: SW-03 FR-05-01(전체 대체 응답) 기준 유지, SW-04 표 2-6 문구만 맞춤. 백트래킹 배정은 후속 후보.
- **함께 정리**: `AR-P3-5`, `AR-P4-1`, `AR-P4-2`.
