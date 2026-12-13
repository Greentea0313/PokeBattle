---
trigger: always_on
description: Six-model roles, fallback order, Run flow and review routing for the Pokémon battle helper (lightweight version of the ChronoLedger pipeline, project-plan §5.3).
---

# 협업 규칙 (경량판)

근거: `docs/SW-01_소프트웨어_개발_계획서.md` §2.1·§3·§6.1, `docs/project-plan.md` §5.3.

## 1. 인력·역할

| 모델 | 역할 | 맡는 일 | 대체 순서 |
| :--- | :--- | :--- | :--- |
| Claude Opus | PM(책임프로그래머) | 요구사항·설계, Run 등록·수용 기준, 핵심 구현(후보 계산·AI 응답 검증), 통합 리뷰, 병합, 문서 마감 | Gemini 4 Argon(설계·검수) / Gemini 4 Neon(구현) |
| Gemini 4 Argon | 백업 프로그래머 | 설계 검토, PM 구현분 정적 리뷰, 프롬프트·검증 규칙 감사. **제품 소스(`app/`, `components/`, `lib/`, `functions/`) 직접 수정 안 함** | Claude Opus |
| Gemini 4 Neon | 프로그래머(심화) | Gemini 추천 API(서버 함수)·구조화 출력, 후보 계산 연동, 반복 결함 디버깅 | Gemini 4 Hydrogen |
| Gemini 4 Hydrogen | 프로그래머(기본) | 골격·PWA, 데이터 수집·정규화 스크립트, 배포 설정, Vitest | Claude Sonnet |
| Claude Sonnet | 프로그래머(UI) | 검색·결과 카드·타입 약점 표 화면, 테스트 보강, 저위험 리뷰 | Gemini 4 Hydrogen |
| Gemini 3.8 Flash | 프로그램 사서 | 한국어 이름·아이템 매핑표, 코드 탐색, 문서 정리 | Gemini 4 Hydrogen |

- 사용량 한도로 넘길 때는 위 대체 순서를 따르고 `docs/handoff.md` 행에 `~~원래 모델~~ ➡️ 대체 모델`로 적음.
- 같은 대화 세션에서 PM이 여러 역할을 직접 수행하면, 그 사실과 실제 수행 모델을 행 비고에 그대로 적음(계획상 담당과 실제 수행자를 구분함).

## 2. Run 흐름

- Run 1건 = 기능 묶음 1개, WBS 번호와 연결함(SW-01 표 4-1).
- Step은 `Maker → Reviewer → PM 마감` 3단 고정. 수정 반복(iteration)은 최대 2회.
- **리뷰어 배정**: 기본은 PM. PM이 Maker인 Run(후보 계산·AI 응답 검증)은 Argon이 리뷰함. 위험이 낮은 Step은 Sonnet에 위임 가능.
- **브랜치**: `main`에서 `run/<WBS 번호>-<이름>`을 만들어 작업함. 리뷰 통과 후 PM이 `main`에 `--no-ff` 병합함.
- 원격 저장소 없음(2026-12-13 결정). push 하지 않음.

## 3. 범위 확인 (승격·에스컬레이션)

- 다음은 PM(Opus) 또는 Argon 판단 없이 진행하지 않음:
  - 열린 제품·설계 결정, 수용 기준을 승인 문서(SW-01·SW-04·project-plan)로 정할 수 없는 경우;
  - 추천 점수 가중치·검증 규칙(V-01~V-08)·요청 제한 수치 변경;
  - API 키·Secret 처리, 외부 데이터 이용 조건(출처 표기·재배포 금지) 관련 결정;
  - 협업 규칙·스킬 변경(`.agents/**`, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`).
- 해당하면 작업을 멈추고 `docs/handoff.md`에 `📐 SPEC_NEEDED` 행과 ① 요청 이해 ② 걸린 조건 ③ 결정 필요 사항 ④ 관련 파일을 적음.

## 4. 금지 사항

- Gemini API 키를 코드·문서·커밋·로그·아티팩트에 넣지 않음. 키는 Cloudflare Secret 또는 로컬 `.dev.vars`(git 제외)에만 둠.
- 화면(브라우저)에서 외부 데이터 사이트(CBD·pokedb·PokeAPI)를 직접 호출하지 않음. 수집 CLI만 호출함.
- pokedb는 오픈 데이터 JSON만 받음(HTML 스크래핑 금지). CBD 응답은 미러·재배포하지 않고 정규화 결과만 저장함.
