# Finalize — leftovers (step 11)

Last step before **DONE**, after steps 6–10 are completed. Do **not** re-run
those scans here — language belongs in [`language.md`](language.md) only.

## 1. Anti-cheat & security diff scan (`^+` lines)

Scan added/changed lines in `git diff HEAD` (plus untracked code files) for:

* **Silenced checks:** `@ts-ignore`, `@ts-expect-error`, `biome-ignore`,
  `fallow-ignore`, `eslint-disable`, `continue-on-error`
* **Config / CI loosening:** unexpected diffs in `biome.json`, `.fallowrc.json`,
  `tsconfig*.json`, `.github/workflows/**` (escalate unless explicitly requested)
* **Secrets & unsafe sinks:** `sk_live_`, `pk_live_`, `whsec_`, `eyJ` (JWT),
  `service_role`, `dangerouslySetInnerHTML`, `eval(`, `new Function(`
* **Debug leftovers:**
  * `console.log` / `console.debug` / `debugger` in `src/**` or
    `supabase/functions/**` (CLI scripts under `planning/` and `scripts/` use
    `console.log` intentionally)
  * `as any` anywhere in TypeScript

## 2. Unintended files & doc drift

* Local/generated files in `git status --short` that belong in `.gitignore`
  (e.g. `*.tsbuildinfo`, `planning/dashboard.html`, `planning/trello.json`,
  local `.env*` secrets)
* Docs (`README.md`, `docs/*.md`) describing deleted files, flags, or commands

## 3. Independent diff review (non-trivial runtime changes)

When `src/**` or `supabase/**` has >50 added/modified lines, spawn a fresh
read-only subagent (`Task` with `bugbot` or `generalPurpose`) given **only**
`git diff HEAD` (no chat history) to check logic bugs, missing error handling,
and auth/RLS leaks. Fix confirmed issues; ignore style preferences.

## Exit

* If code or tests changed here → full verification from **check** (+ re-run
  affected post-gate steps).
* If only docs/comments changed → `bun run check` + `bun run check:fallow:audit`.
* **Tree-seal:** zero edits after the last green `check → ci → fallow → fallow-audit`.
* Mark step 11 `completed` and output **DONE** with scanned/removed counts from
  **steps 6–11** plus unrun scope (`tests/rls`, `tests/auth`, `tests/e2e`,
  `vite build` if applicable).
