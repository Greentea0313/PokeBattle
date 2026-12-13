# Pokémon Battle Helper — Agent Instructions

Shared entry point for every coding agent (Claude, Gemini, …) working in this repository. Lightweight port of the ChronoLedger pipeline (`docs/project-plan.md` §5.3).

## 1. Always Read (short)

- [.agents/rules/language.md](.agents/rules/language.md) — Answer the user in Korean itemized style (~함, ~임). App UI text is Korean.
- [.agents/rules/agent_rules.md](.agents/rules/agent_rules.md) — Think before coding, simplicity first, surgical changes, verifiable goals.
- [.agents/rules/collaboration.md](.agents/rules/collaboration.md) — Six-model roles and fallbacks, Run flow (`Maker → Reviewer → PM 마감`, max 2 iterations), escalation (`📐 SPEC_NEEDED`), hard prohibitions (API key, external data calls from the browser).

## 2. Read Only When Needed (skills)

| Situation | Read |
| :--- | :--- |
| The user says **`"인수인계 문서를 확인해"`** | [.agents/skills/handoff/SKILL.md](.agents/skills/handoff/SKILL.md) |
| Your `docs/handoff.md` row is Maker | [.agents/skills/maker/SKILL.md](.agents/skills/maker/SKILL.md) |
| Your row is Reviewer | [.agents/skills/reviewer/SKILL.md](.agents/skills/reviewer/SKILL.md) |
| You register or close out a Run (PM) | [.agents/skills/orchestrator/SKILL.md](.agents/skills/orchestrator/SKILL.md) |

Claude Code reads the copy in `.claude/skills/`, kept in sync by `scripts/collaboration/Sync-Skills.ps1` (run it after editing `.agents/skills/`; `-Check` only compares).

## 3. Code Rules

- **Stack**: TypeScript, Next.js App Router with `output: 'export'`, React, Tailwind CSS, Vitest. Recommendation API is a Cloudflare Pages Function (`functions/api/recommend.ts`). No login, no DB.
- **Layout** (SW-04 표 2-1): `app/` + `components/` + `lib/client/` (browser), `lib/core/` (shared deterministic logic, used by both browser and function), `functions/` (server), `scripts/data/` + `mapping/` (data CLI), `data/` (normalized JSON, committed), `config/` (scoring weights), `tests/` (cross-module tests; unit tests may sit next to the file as `*.test.ts`).
- `lib/core/` must stay free of browser/DOM and Node-only APIs so the Pages Function can import it.
- Numbers (candidate scores, type multipliers, set assignment) come from deterministic code; Gemini only picks among candidates and writes explanations (SW-03 §1.4).
- Never put the Gemini API key in code, docs, commits, logs or artifacts. Local dev uses `.dev.vars` (git-ignored).
- The browser never calls CBD, pokedb, PokeAPI or Gemini directly.
- Colors via Tailwind theme tokens in `tailwind.config.ts` (no raw hex in components). UI copy uses 해요체.

## 4. Checks

```text
npm run typecheck   # tsc --noEmit
npm run lint        # eslint
npm test            # vitest run
npm run build       # next build (static export to out/)
```

## 5. Key Documents

- `docs/spec/SW-03_소프트웨어요구분석서.md` — requirements authority (FR/IF/PR/HR/EX/CR, acceptance tests AT-01~16).
- `docs/spec/SW-04_소프트웨어상세설계서.md` — design authority (packages, classes, sequence and state diagrams).
- `docs/SW-01_소프트웨어_개발_계획서.md` — plan, WBS (표 4-1), roles.
- `docs/project-plan.md` — data source research and early decisions.
- `docs/handoff.md` (dispatch table), `docs/progress.md`, `docs/changelog.md`, `docs/reviews/` (review meeting records).
- `artifacts/schemas/*.schema.json` + `scripts/collaboration/validate_collaboration_artifact.py` — review/test artifact validation.
