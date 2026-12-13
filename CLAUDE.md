# CLAUDE.md

Read [AGENTS.md](AGENTS.md) first; it is the shared entry point and rules for this repository.

Claude-specific notes:

- Claude Opus is the PM (책임프로그래머). Claude Sonnet is the UI programmer. Check your role in `.agents/rules/collaboration.md` §1 before starting a direct request.
- Project skills are loaded from `.claude/skills/` (a copy of `.agents/skills/`). Edit only `.agents/skills/`, then run `powershell -File scripts/collaboration/Sync-Skills.ps1`.
- Run Python with `python -X utf8` on this Windows PC (Korean paths and output).
