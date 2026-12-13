# 포켓몬 배틀 도우미 (Pokémon Battle Helper)

포켓몬 챔피언스 싱글 배틀(레귤레이션 M-C)에서 고른 포켓몬 1~2마리로 나머지 팀원·역할·추천 세트·타입 약점을 알려 주는 웹 PWA. 비공식 팬 프로젝트임.

- 요구사항: `docs/spec/SW-03_소프트웨어요구분석서.md` / 설계: `docs/spec/SW-04_소프트웨어상세설계서.md`
- 에이전트 작업 규칙: `AGENTS.md`

## 명령

| 명령 | 용도 |
| :--- | :--- |
| `npm run dev` | 개발 서버 |
| `npm run typecheck` / `npm run lint` / `npm test` | 타입 검사 / ESLint / Vitest |
| `npm run build` | 정적 export(`out/`) |

## 데이터 출처

- Pokemon Champions Battle Data (https://championsbattledata.com/)
- 배틀 데이터베이스 챔피언스 (https://champs.pokedb.tokyo/) 상위 구축 오픈 데이터
- PokeAPI (https://pokeapi.co/)
