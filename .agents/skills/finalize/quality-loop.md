# Finalize — quality loop

Details for fix priority, scope, and escalation. The state machine and restart table live in [`SKILL.md`](SKILL.md).

## Fix priority inside a failing step

`bun run check:ci` runs Biome CI → `tsc` → `bun test code`. Fix in this order; do not chase downstream symptoms:

1. **Biome / check**
2. **TypeScript** (`tsc`) — often causes test failures below
3. **Code tests** (`tests/code/` only) — **do not edit tests while `tsc` still fails**; re-run after types are green
4. **SQL migrations** (`bun run lint:sql`) — run inside CI gate whenever `supabase/migrations/**` is in session diff
5. **Fallow** — only once check + ci are green; then dead code → duplication → complexity ([`fallow.md`](fallow.md)), then **`bun run check:fallow:audit`**
6. When extracting for dupes/CRAP: **no single-caller modules** — named function stays in the calling file unless ≥2 production importers ([`single-caller.md`](single-caller.md))
7. After gates green: recompute session diff, then run steps 6–11 in order — [`single-caller.md`](single-caller.md) → [`no-legacy.md`](no-legacy.md) → [`test-theater.md`](test-theater.md) → [`comments.md`](comments.md) → [`language.md`](language.md) → [`leftovers.md`](leftovers.md). Never skip because CI is green; never fold 6–10 into leftovers.

## Fix size

Prefer the **smallest change that genuinely resolves the finding**.

- Cosmetic or one-line root causes → keep the diff tiny
- High complexity / CRAP that needs structure → a real refactor is appropriate (still the smallest *effective* change, not theater)
- Never invent a new file for a helper with only one caller

## Scope

- In: `bun run check`, `bun run check:ci` (incl. `tests/code/`),
  `bun run check:fallow`, `bun run check:fallow:audit`, types via `bun run db:types`

- Out: `tests/auth`, `tests/rls`, `tests/e2e`
- Never: remote `db:reset` (user-only). Local `bun run db:reset` / `bun run db:reset local` OK when types/schema are out of sync; then `bun run db:types`

## Escalation

Stop and ask the user when any of these hold:

1. **No progress (primary)** — track Biome errors + `tsc` errors + failing code tests + Fallow / audit findings each iteration. If that count does not drop for **two consecutive** iterations, stop. Count fallow-only and fallow-audit-only retries separately from full outer passes.
2. **Hard caps** — 5 full outer passes without all-green, or 10 consecutive fallow-only / fallow-audit-only retries without green (backstop; no-progress should usually fire first).
3. **Out of scope** — design decision, destructive change, work outside the task, or tool config (Fallow/Biome) — ask first; see [`fallow.md`](fallow.md) (never silence / never edit config to pass).
4. **Ambiguous** — root cause still unclear after reading the full output.
5. **Types vs schema / DB down** — `db:types` fails because local DB is stopped → ask user to start it. Migrations/seeds not on local DB → agent may `bun run db:reset` then `bun run db:types`. Remote reset (`bun run db:reset <env>`) remains user-only.

On escalation: failing step, exact error, what was tried, structured options. Do not stage, commit, or retry blindly.
