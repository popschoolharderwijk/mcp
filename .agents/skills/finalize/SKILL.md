---
name: finalize
description: >
  Continuous quality fix loop in caveman mode. Regenerates Supabase types once, then
  runs check → CI → Fallow → Fallow audit until all four pass. Fallow failures retry
  fallow only; audit failures retry audit (then verify from check). Complexity/CRAP:
  real fixes and behavior-asserting tests only — never coverage theater. After gates,
  four separate mandatory steps (no-single-caller, no-legacy, remove test theater,
  diff-narration comments), then residual review (language + leftovers). Use only when
  the user explicitly asks to finalize, run the quality gates, clean up before a
  commit/PR, or get the repo green.
---

# Finalize

Get the repo green. Done only when `bun run check`, `bun run check:ci`,
`bun run check:fallow`, and `bun run check:fallow:audit` all exit 0 in one
consecutive outer pass, **and** all five post-gate steps pass on the diff.

## Scope ("session diff")

Define the file set once up front:

* `git diff --name-only HEAD` plus non-ignored untracked paths from `git status --short`

Use this exact set for every post-gate scan (`single-caller`, `no-legacy`,
`test-theater`, `comments`, `review`).

## Load once

1. **Caveman** — read and follow [`.agents/skills/caveman/SKILL.md`](../caveman/SKILL.md) for the whole run (default **full**).
2. **Fallow / CRAP** — read [`fallow.md`](fallow.md) before fixing any Fallow / audit finding.
3. **Loop details** — read [`quality-loop.md`](quality-loop.md) for fix priority, escalation, and scope.
4. **Language** — read [`language.md`](language.md).
5. **Post-gate steps** (keep separate — read each before running it):
   [`single-caller.md`](single-caller.md), [`no-legacy.md`](no-legacy.md),
   [`test-theater.md`](test-theater.md), [`comments.md`](comments.md),
   [`review.md`](review.md).

## Progress UI (mandatory)

Before types / git inspect, **invoke** `TodoWrite` via `CallDynamicTool` (`namespace: "cursor"`, `toolName: "TodoWrite"`, `merge: false`). Schema discovery alone does not count; never run gates before the first successful write. Same tool call for every status update.

Exact items (never fold 6–9 into 10):

1. `bun run db:types (once)`
2. `bun run check`
3. `bun run check:ci`
4. `bun run check:fallow`
5. `bun run check:fallow:audit`
6. `no single-caller modules`
7. `no-legacy pass`
8. `remove test theater (session test diff)`
9. `remove diff-narration comments`
10. `review.md residual (language + leftovers)`

Mark active item `in_progress`, finished `completed`. On a verification restart from `check`, reset 2–5 as appropriate and leave 6–10 `pending` until that pass finishes (re-run any post-gate step whose inputs changed).

## Commands

| Step | Command | Role |
|------|---------|------|
| types | `bun run db:types` | Once at start (types regen — **not** a DB reset; default local, or pass env) |
| check | `bun run check` | Biome verify (no write) |
| ci | `bun run check:ci` | Biome CI + `tsc` + code tests |
| fallow | `bun run check:fallow` | Full-project dead code, duplication, complexity/CRAP |
| fallow-audit | `bun run check:fallow:audit` | Changed-file gate (`fallow audit`; matches PR CI) |

`bun run fix` is the Biome write command (not a gate) — run only when `check` fails on auto-fixable issues. Never run `supabase db reset` (any variant). Never run `tests/auth`, `tests/rls`, or `tests/e2e`.

## State machine

1. Run **types** once. If red, fix and retry types. Never run again this finalize.
2. Run **check → ci → fallow → fallow-audit**.
3. **check** red → `bun run fix` or edit → restart **check**.
4. **ci** red → fix → restart **check**.
5. **fallow** red → fix → **retry fallow only** until green → **fallow-audit**.
6. **fallow-audit** red → fix → **retry fallow-audit only** until green.
7. Whenever **fallow** or **fallow-audit** recovered from red, run one full verification pass: **check → ci → fallow → fallow-audit**.
8. Once 2–5 are green consecutively, run post-gate steps **in order**:
   `single-caller` → `no-legacy` → `test-theater` → `comments` → `review`.
9. Only when 2–10 are green with zero pending edits: **DONE**. Report concrete counts from step 8 (files scanned, findings removed).

**Restart after post-gate edits:**

| Post-gate edit | Next |
|----------------|------|
| Any code or test file edited | Full verification pass from **check**; re-run later post-gate steps affected |
| Comments or docs only edited | Run **check** (`bun run fix` if formatting fails, then **check**) |

## Preserve existing work

Inspect `git status` and `git diff` before the first mutating command. Treat existing changes as user-owned; never discard them or stage/commit (`git add`/`git commit`). After repo-wide autofixes, check the diff and revert unrelated noise.

## Rules (short)

1. `TodoWrite` first; keep all 10 items accurate.
2. Never skip gates; fix order inside `ci`: Biome → `tsc` → `tests/code/`.
3. Never suppress Fallow/Biome (`fallow-ignore`, `_` hacks, config edits).
4. Never fix CRAP with theater tests; no single-caller helper files; no legacy shims; no diff-narration comments.
5. Escalate on no-progress / caps / out-of-scope — [`quality-loop.md`](quality-loop.md).
