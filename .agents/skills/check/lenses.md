# Check — lenses

Apply **all** lenses every run. Skip only a section’s *UI* or *tests* body when that surface is absent from scope (still print `N/A` in the report).

When invocation includes `plan <path>`, also run plan verification ([`plan.md`](plan.md)) and report **Plan fit**. That is extra; it does not replace these five lenses.

**Repo portability:** do not hardcode one codebase’s stack, copy language, icon library, or file naming. Infer conventions from the scoped diff and neighboring code. If the repo has its own agent rules/docs, prefer those over inventing policy.

## 1. Code quality

Look for:

- Unclear control flow, deep nesting, god modules that should split by responsibility (not by line-count theater)
- Types: `any`, lying casts, hand-edited generated sources, temporary “until codegen” shims
- Error handling: swallowed errors, missing user-facing failure paths, inconsistent with neighbors
- API/contract drift: callers not updated to a single current surface; unsolicited compatibility shims
- Comments: diff narration / pending-work sticky notes
- Side-effect-free logic mixed into IO/UI modules when the repo already separates them (follow local pattern)

## 2. Modern UI design

Only when UI/CSS/client presentation is in the diff.

- Run **modern-web-guidance** for the actual primitives touched (dialog, table, form, focus, etc.)
- Prefer existing shared UI primitives in this repo before inventing new ones
- Match established icon/copy/layout conventions visible in neighboring UI
- Flag generic/overbuilt layout when the change invents a new visual system instead of extending the app’s

## 3. Bugs

Prefer concrete failure modes:

- Incorrect conditionals, off-by-one, broken null/empty handling
- Order bugs (e.g. local delete before remote unlink when the product requires the opposite)
- Authz: privileged UI/actions reachable without the same server check
- Race/stale state: effects missing deps in a dangerous way, stale closures on mutations
- Data: wrong id field, partial update, unique constraint blind spots
- Tests that assert the wrong behavior (green but incorrect product rule)

## 4. Code bloat

- New files with a **single** non-test importer that should be a local function/component — unless a clear feature/screen boundary or an established shared-helper pattern in this repo
- Duplicated blocks that should share one helper (≥2 real call sites)
- Unnecessary wrappers, pass-through components, unused exports left behind
- Drive-by refactors unrelated to the change’s intent
- Compatibility shims / dual names nobody asked for

## 5. Test theater

When tests are in scope: if this repo has a test-theater skill/doc, follow that; otherwise apply the rules below.

Quick saboteur: if production returned a constant / deleted a branch and the test would still pass → theater.

Also flag:

- Missing coverage for a **non-obvious** branch you called out under Bugs/Quality (not “add tests for every line”)
- New helpers exported **only** so a catalog/allowlist test can exist
- Allowlist/enum round-trips and dictionary/catalog tests that only restate a table

## Severity guide

| Severity | Use when |
|----------|----------|
| `blocker` | Wrong/unsafe behavior, authz hole, data loss, broken invariant |
| `should-fix` | Real quality/bloat/theater/UI issue that should not merge as-is |
| `nit` | Small clarity/consistency polish; do not flood the report. Still always becomes a handoff Task when reported (see [`handoff.md`](handoff.md)) |
