# 포켓몬 배틀 도우미 (Pokémon Battle Helper)

포켓몬 챔피언스 싱글 배틀(레귤레이션 M-C · 시즌 M8 스냅샷 기준)에서 사용자가 고른 포켓몬 1~2마리를 바탕으로 나머지 팀원, 역할, 추천 세트, 타입 약점을 안내하는 웹 PWA임. **비공식 팬 프로젝트**이며, 로그인·DB·외부 배포 없이 로컬 환경에서 전체 기능을 실행할 수 있음.

- 요구사항: `docs/spec/SW-03_소프트웨어요구분석서.md`
- 상세 설계: `docs/spec/SW-04_소프트웨어상세설계서.md`
- 협업 규칙: `AGENTS.md`

## 빠른 로컬 실행

사전 요구: Node.js 20 이상

```bash
npm install
npm run preview
```

- `npm run preview`는 정적 빌드(`npm run build`)와 로컬 Pages Functions 서버(`wrangler pages dev`)를 함께 띄워 화면과 `POST /api/recommend`를 같은 로컬 주소(기본 `http://localhost:8788`)에서 실행함.
- **API 키 없이 실행**: 별도 설정 없이 바로 동작하며, AI 대신 상위권 데이터 기반 **대체 응답**으로 팀·역할·추천 세트·약점표를 모두 확인할 수 있음.
- **Gemini AI 추천까지 실행**:
  1. `.dev.vars.example`을 복사해 `.dev.vars` 파일을 만듦(`.dev.vars`는 `.gitignore` 제외 대상이며 커밋·제출물에 포함하지 않음).
  2. `.dev.vars`에 `GEMINI_API_KEY=<발급받은 키>`를 입력함.
  3. `npm run preview`를 실행(이미 실행 중이면 `Ctrl+C` 후 재시작).
- **모델 설정**(`wrangler.toml`): 기본값은 `GEMINI_MODEL = "gemini-3.5-flash-lite"`, `GEMINI_THINKING_BUDGET = "off"`임(8초 제한 내 안정 응답 기준). 필요하면 `GEMINI_MAX_OUTPUT_TOKENS`(기본 `4096`), `GEMINI_THINKING_BUDGET`(사고 지원 모델은 `"0"`)을 조정할 수 있음.
- 참고: `npm run dev`는 Next.js 화면만 띄우며 `/api/recommend` 서버 함수가 없으므로, 추천 시연에는 `npm run preview`를 사용함.

## 주요 기능

- **포켓몬 검색·선택**: 공식 한국어 이름 부분 일치·초성 검색, 리전폼·메가진화 구분, 인기 포켓몬·타입 필터, 최대 2마리·같은 종 중복 방지.
- **결정론적 후보 계산**: 순위 가중(1~100위 3.0·101~500위 2.0·그 외 1.0) 동시 등장 비율, 입력 약점 보완, 역할·공격 성향 보정으로 상위 15마리 후보 산출(`config/scoring.json`).
- **AI 추천 및 사후 검증**: 후보 ID `enum` 구조화 출력으로 Gemini 호출(8초 제한, 재시도 없음), 서버에서 검증 규칙 V-01~V-08 검사 후 통과분만 반환, 실패 시 데이터 기반 대체 응답 자동 전환.
- **추천 세트·체크 목록**: 게임 입력 순서(특성 → 성격 → 능력 포인트 방향 → 지닌물건 → 기술 4개)와 항목별 사용률 막대, 팀 내 지닌물건 비중복 배정, 2~3위 대안 세트, 입력 조합별 브라우저 체크 목록(`localStorage`).
- **타입 약점 요약·용어 도움말**: 18×18 타입 상성과 특성 보정 16종을 반영한 약점표(빨강·노랑 강조, 막아 줄 팀원 표시), `data/glossary.json` 기반 `?` 용어 도움말.
- **PWA·운영 안전장치**: 오프라인 안내, 첫 추천 뒤 홈 화면 설치 안내(7일 닫기), 빌드 시 `public/sw.js` 캐시 버전 자동화, 요청 제한(분당 5회·하루 50회)·24시간 AI 응답 캐시(로컬은 메모리 동작).

## 명령어

| 명령 | 용도 |
| :--- | :--- |
| `npm run preview` | 빌드 + 로컬 서버(`wrangler pages dev`, 화면 + `/api/recommend` 전체 실행) |
| `npm run dev` | Next.js 개발 서버(화면 전용, 추천 API 미포함) |
| `npm run typecheck` | TypeScript 타입 검사(`tsc --noEmit`) |
| `npm run lint` | ESLint 정적 검사(`next lint`) |
| `npm test` | Vitest 전체 테스트(단위·컴포넌트·통합) |
| `npm run build` | 세트 파일 생성·SW 캐시 버전 갱신 후 정적 export(`out/`) |
| `npm run data` | 정규화 스냅샷 재수집 CLI(CBD M8·pokedb M8·PokeAPI, 시즌당 1회) |

## 디렉터리 구성

| 경로 | 역할 |
| :--- | :--- |
| `app/`, `components/`, `lib/client/` | Next.js 정적 화면(React·Tailwind), 검색·세트·설치 안내 클라이언트 로직 |
| `lib/core/` | 화면·서버 함수 공용 순수 로직(도메인 타입, 18×18 상성표, 특성 보정, 약점 분석, 역할 판정) |
| `functions/` | Cloudflare Pages Function(`POST /api/recommend`) — 후보 계산, Gemini 호출, V-01~V-08 검증, 대체 응답, 요청 제한·캐시·알림 |
| `data/`, `config/` | 정규화 스냅샷 JSON(`pokemon`, `sets`, `cooccurrence`, `dictionary`, `glossary`, `version`) 및 점수 가중치 설정 |
| `scripts/data/`, `mapping/` | 데이터 수집·정규화 CLI, 수동 한국어 매핑표, 빌드 전 세트 분할·SW 버전 갱신 스크립트 |
| `tests/` | 데이터 무결성·설정·매니페스트·대표 입력 30건 통합 테스트 |

## 선택 환경 변수 (로컬에서는 비워 둬도 무방)

- `RATE_LIMIT_SALT`: 요청 제한 IP 해시용 Secret(미설정 시 기본값 사용, IP 원문은 저장·로깅하지 않음).
- `DISCORD_WEBHOOK_URL`: 5분 내 Gemini 5회 연속 실패 시 장애 알림 전송용 Secret(재알림 간격 30분).
- `RECOMMEND_KV`: Cloudflare 배포 시에만 `wrangler.toml`에 바인딩. 로컬 및 미바인딩 환경에서는 내장 메모리(`MemoryKv`)로 자동 동작함.

## 데이터 출처 및 고지

- Pokemon Champions Battle Data (https://championsbattledata.com/)
- 배틀 데이터베이스 챔피언스 (https://champs.pokedb.tokyo/) 상위 구축 오픈 데이터
- PokeAPI (https://pokeapi.co/)
- 이 프로젝트는 닌텐도·주식회사 포켓몬·게임프리크와 무관한 비공식 팬 프로젝트이며, 공식 로고·일러스트를 사용하지 않음.
