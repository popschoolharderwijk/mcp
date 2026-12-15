# Check — plan verification

When invocation includes `plan <path>`, verify the **resolved diff scope** against that plan. Plan mode **adds** a lens; it does not replace Bugs / Quality / Bloat / UI / Theater.

## Resolve path

1. Take the path after `plan` (e.g. `./plans/foo.md`, `plans/foo.md`).
2. Read the file. Missing/unreadable → **ask once** or stop with clear error; do not invent plan contents.
3. Prefer the plan’s checklist / steps / acceptance criteria as the contract. If the plan is prose-only, extract an explicit work list (bullets/sections) before comparing.

## Compare (mandatory)

Build three buckets from plan ↔ diff:

| Bucket | Meaning |
|--------|---------|
| **Done** | Plan item has matching evidence in the scoped diff |
| **Missing** | Plan item has little/no evidence in the scoped diff |
| **Extra** | Scoped diff work not asked by the plan (drive-by / scope creep) |
| **Deviant** | Plan intent present but implementation differs in a material way (wrong approach, partial, opposite order, etc.) |

Rules:

- Judge **evidence in scope only** (staged / unstaged / branch as resolved). Do not credit unstaged files during `/check staged plan …`.
- Partial plan item → `Missing` or `Deviant`, not Done.
- “Extra” is not automatically bad — severity by risk (`nit` vs `should-fix`).
- Do not rewrite the plan file.

## Report section

Under **Plan fit**, list:

- Plan path
- Short plan intent (1–2 fragments)
- Done / Missing / Extra / Deviant as bullet lists (or `None`)
- Plan verdict line: `plan-covered` / `plan-gaps` / `plan-mismatch`

Missing / Deviant (and Extra that need cleanup) use **P#** records with Problem / Action / Accept — same shape as findings in [`handoff.md`](handoff.md). Those IDs must appear in the `agent-handoff` task list.
