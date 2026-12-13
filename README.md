# 포켓몬 배틀 도우미 (Pokémon Battle Helper)

포켓몬 챔피언스 싱글 배틀(레귤레이션 M-C)에서 고른 포켓몬 1~2마리로 나머지 팀원·역할·추천 세트·타입 약점을 알려 주는 웹 PWA. 비공식 팬 프로젝트임.

- 요구사항: `docs/spec/SW-03_소프트웨어요구분석서.md` / 설계: `docs/spec/SW-04_소프트웨어상세설계서.md`
- 에이전트 작업 규칙: `AGENTS.md`

## 명령

| 명령 | 용도 |
| :--- | :--- |
| `npm run dev` | 개발 서버(화면만. 추천 API는 없으므로 추천까지 보려면 `npm run preview`) |
| `npm run typecheck` / `npm run lint` / `npm test` | 타입 검사 / ESLint / Vitest |
| `npm run build` | 정적 export(`out/`). 먼저 `public/data/sets/` 세트 파일을 만듦 |
| `npm run data` | 데이터 수집·정규화(CBD M8·pokedb M8·PokeAPI). 시즌당 1회만 |
| `npm run preview` | 빌드 후 `wrangler pages dev`로 화면과 `/api/recommend`를 함께 실행 |

## 추천 API 설정 (Cloudflare Pages)

- **Gemini API 키**는 직접 등록해야 함. 코드·문서·커밋에 넣지 않음
  - 배포: Cloudflare 대시보드 → Pages 프로젝트 → Settings → Variables and Secrets → `GEMINI_API_KEY`(Secret)
  - 로컬: `.dev.vars.example`을 `.dev.vars`로 복사해 값 입력(`.dev.vars`는 git 제외)
  - 키가 없으면 추천 API는 항상 대체 응답(데이터 계산 결과)을 돌려줌
- **모델 및 생성 설정**: `wrangler.toml`의 `GEMINI_MODEL`(기본 `gemini-3.5-flash-lite`, `GEMINI_THINKING_BUDGET = "off"`). 필요하면 `GEMINI_MAX_OUTPUT_TOKENS`(기본 `4096`), `GEMINI_THINKING_BUDGET`(사고 지원 모델은 `0`)을 환경 변수로 조정함
- **KV**(요청 제한·응답 캐시): `npx wrangler kv namespace create RECOMMEND_KV` 후 `wrangler.toml`의 `[[kv_namespaces]]` 주석을 풀고 id 입력. 요청 제한은 클라이언트·일 단위 단일 키로 기록해 쓰기를 줄이며, KV 오류 시 인스턴스 메모리 제한으로 폴백함
- 선택 Secret:
  - `RATE_LIMIT_SALT`: IP 해시용 값(IP 원문 미저장)
  - `DISCORD_WEBHOOK_URL`: 5분 내 Gemini 5회 연속 실패 시 장애 알림 전송(재알림 간격 30분)

## 현재 범위

- 포함: 검색·선택, 추천 API(후보 계산·Gemini·검증·대체 응답·Discord 장애 알림), 결과 카드, 추천 세트 상세·체크 목록, 용어 도움말, 타입 약점표, 소개·출처, PWA(설치 안내·오프라인 안내·SW 캐시 버전 자동화)

## 데이터 출처

- Pokemon Champions Battle Data (https://championsbattledata.com/)
- 배틀 데이터베이스 챔피언스 (https://champs.pokedb.tokyo/) 상위 구축 오픈 데이터
- PokeAPI (https://pokeapi.co/)
