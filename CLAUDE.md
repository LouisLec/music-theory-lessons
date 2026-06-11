## Stack & conventions

This is a **FoldKit** app (MVU/Elm architecture on Effect-TS). The full, canonical
coding conventions live in **`AGENTS.md`** — read it before writing any app code, and
honor it strictly (unidirectional flow, model-as-schema, Commands for effects, no
`switch`/`for`/`let`, `Array<T>` not `T[]`, etc.). The vendored framework source,
examples, and production apps are in **`repos/foldkit/`** (read-only reference).

This is also a **`teach` workspace** (skill in `.claude/skills/teach`): `MISSION.md`,
`NOTES.md`, `RESOURCES.md`, `learning-records/`. Lessons and reference sheets live
**inside the app**, not as standalone HTML. Working language with the user: **French**.

## Agent skills

### Issue tracker

Issues and PRDs live in this repo's GitHub Issues (`LouisLec/music-theory-lessons`), via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default canonical vocabulary — `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.
