# 진행 기록 (progress.md)

> 최신 항목을 맨 위에 추가함. 항목당 3~5줄. 상세 기록은 `docs/handoff.md` Run 블록에 둠.

## 2026-12-13

- **R8 마감 (Gemini 4 Neon, PM 마감 대체)**: 자체 리뷰(P1·P2 0건, P3 3·P4 2) 후 `main` `--no-ff` 병합(`78efdad`), `main`에서 typecheck·lint·Vitest(27파일 123건)·build 통과. 남은 P3·P4는 후속 후보로 기록.
- **R8 등록·Maker 완료 (Gemini 4 Neon, Opus 대체)**: `r8-ops`(브랜치 `run/9-ops`) — Discord 장애 알림(FR-13-02), 요청 제한 단일 KV 키 절감·폴백(R4-P4-2), Gemini `maxOutputTokens` 4096·설정화(`AR2-P3-1`), 용어 도움말(FR-09), 설치 안내(FR-11-04), SW 캐시 버전 자동화 구현. 검사 4종·함수 번들·Vitest 27파일 123건 통과(Target `1333f0b`). 리뷰 대기.
- **argon-cross-review 마감 (Claude Opus, PM)**: R3·R4 교차 리뷰 2회차까지 완료(P2 3건 수정, 점수·역할 규칙 PM 결정 반영). 남은 P3 1건·P4 3건은 후속 후보. `main` 병합 `8f419ff`.
- **R7 마감 (Claude Opus, PM)**: 추천 세트 상세·대안 세트·체크 목록. 2회차에서 대안 세트 지닌물건 겹침 확인 추가. `main` 병합 `13371c0`.
- **R7 등록 (Claude Opus, PM)**: `r7-sets`(SCR-04 세트 상세), 브랜치 `run/7.2-sets`. 사용자 승인("네, 진행해").
- **R6 마감·MVP 완료 (Claude Opus, PM)**: 대표 입력 30건 통합 확인, 테스트 88건 통과. 남은 확인: 실제 Gemini 키·KV·브라우저 서비스 워커. `main` 병합 `2e9a681`.
- **R6 등록 (Claude Opus, PM)**: `r6-integration`, 브랜치 `run/8-integration`.
- **R5 마감 (Claude Opus, PM)**: 검색·결과 카드·약점표·소개·오프라인·서비스 워커. 세트 상세·체크 목록은 MVP 밖. `main` 병합 `ac58b4e`.
- **R5 등록 (Claude Opus, PM)**: `r5-ui`, 브랜치 `run/7-ui`.
- **R4 마감 (Claude Opus, PM)**: 추천 API(요청 제한·캐시·Gemini·V-01~V-08·대체 응답). 2회차에서 KV 실패 처리 수정. 실제 Gemini 호출은 키 등록 후 확인 필요. `main` 병합 `65e193a`.
- **R4 등록 (Claude Opus, PM)**: `r4-recommend-api`, 브랜치 `run/6.2-recommend-api`.
- **R3 마감 (Claude Opus, PM)**: 타입 상성·약점 분석·역할 판정·후보 점수. Vitest 44건 통과, 자체 리뷰 P3 2건·P4 1건. `main` 병합 `824de77`.
- **R3 등록 (Claude Opus, PM)**: `r3-candidates`, 브랜치 `run/6.1-candidates`. PM 구현분이라 Argon 교차 리뷰를 예약 행으로 남김.
- **R2 마감 (Claude Opus, PM)**: 데이터 CLI·M-C/M8 스냅샷(342항목, 메가 80, pokedb M8 164팀). 이름 누락 0, 규칙 생성 이름 50개는 확인 권장. `main` 병합 `377f5dd`.
- **R2 등록 (Claude Opus, PM)**: `r2-data` 브랜치 `run/5-data`. CBD `Current`가 M9로 넘어가 `season=M8` 명시 수집으로 정함. pokedb M8 공개 확인 → 사용자 선택으로 동시 등장 비율을 M8로 전환(M7 결정 대체).
- **R1 마감 (Claude Opus, PM)**: 협업 체계 이식·Next.js 정적 export·Tailwind·Vitest·PWA 골격. 검사 4종 통과, 자체 리뷰 P3 1건(서비스 워커 캐시 → R5), P4 1건. `main` 병합 `763c27c`.
- **R1 시작 (Claude Opus, PM)**: 사용자 지시로 구현 착수. 범위 = MVP 먼저, 데이터 = M-C·M8 고정, 방식 = 협업 파이프라인 이식, Git = 로컬 `git init`만(원격 없음).
- 역할 확인: Claude Opus(High) — 범위 안(PM의 Run 등록·협업 체계 구성, 계획상 Maker 작업은 사용자 지시로 PM이 대행하고 handoff 비고에 기록).
- `main` 첫 커밋 `4bb6e3f`(기획 문서), Run 브랜치 `run/4-foundation` 생성.
