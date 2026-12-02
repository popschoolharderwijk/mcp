# Finalize — Fallow / CRAP

Read this before fixing any `bun run check:fallow` or `bun run check:fallow:audit`
finding. Single-caller extracts: [`single-caller.md`](single-caller.md). Theater
tests: [`test-theater.md`](test-theater.md).

## What the gates cover

`bun run check:fallow` fails on:

| Category | Fix approach |
|----------|--------------|
| Dead code | Remove or wire up unused files/exports/deps (trace with `fallow dead-code` if unsure) |
| Duplication | Share real logic — see **Duplication extracts** below |
| Complexity (incl. CRAP) | Smallest change that genuinely resolves the finding — real refactor and/or quality tests below |

`bun run check:fallow:audit` (`fallow audit`) gates **changed files** (dead code +
complexity + duplication for the changeset). Same fix rules; default gate is
new-only vs the merge base. Fix introduced findings; do not widen Fallow/Biome
config to silence them.

## Never silence the signal

When Fallow reports dead code, duplication, or complexity: **fix the underlying
problem**. Do not mask exit code 1 (issues found is a normal result).

Never:

* `// fallow-ignore-next-line`, `// fallow-ignore-file`, or any `fallow-ignore`
* Prefixing identifiers with `_` to dodge unused-export / unused-variable findings
* Leaving duplicated code in place and annotating instead of consolidating
* Editing `.fallowrc.json` / Biome config, widening `ignorePatterns`,
  `health.ignore`, overrides, rule `off`/`warn`, complexity/`maxCrap` caps,
  duplication thresholds, or baselines — just to hide findings
* Treating “tests also get CRAP scores” as license to ignore a path

Threshold and policy changes are **user decisions**. Escalate; do not apply
unless the user asked for that exact config edit.

Fix instead: remove truly unused exports/files/deps; extract shared helpers for
real duplication (≥2 callers); refactor complex functions; justify intentional
public API structurally (barrel / public entry), not via ignore comments.

## Fix order within Fallow

1. **Dead code** — often shrinks dupe/complexity noise
2. **Duplication** — shared modules for clone groups (**only** when ≥2 callers)
3. **Complexity / CRAP** — see below
4. **Audit** — after full `check:fallow` is green, run `check:fallow:audit` and fix any fail verdict

## Duplication extracts (single-caller ban)

When collapsing a clone group:

* **Two or more** production call sites → extract a shared module / helper and update all callers.
* **Would be only one caller** after “extract” → do **not** create a new file. Keep a **named function in the calling file** ([`single-caller.md`](single-caller.md)).
* Do **not** leave a re-export stub after moving code.

Same rule when splitting for CRAP: a helper used by one module stays local in that module.

## Complexity / CRAP quality bar

CRAP = complexity × low coverage. Lowering CRAP is allowed **only** via a genuine fix: real refactoring and/or **behavior-asserting tests** ([`test-theater.md`](test-theater.md) — no coverage theater).

When cyclomatic/cognitive complexity is high: split real responsibilities; extract helpers that encode non-trivial rules (validation, branched mapping, domain logic) — not wrappers around one expression. Prefer **local named functions in the same file** unless a second caller needs the helper.

**Smell check:** *If I inlined this helper back into the caller, would the test still be worth keeping?* If no → do not extract; refactor or test at the right layer.

## Test theater (do not use to green Fallow)

Do **not** silence Fallow with weak tests. Full reject list + mandatory finalize
scan: [`test-theater.md`](test-theater.md) (step 8 — after gates, `single-caller`,
and `no-legacy`, before `comments` / `language` / `leftovers`).

**CRAP playbook:** simplify the flagged function (fewer branches, `Set` membership, inline) **before** considering a test. A test is allowed only if it locks a non-obvious rule that survives inlining.

Prefer: delete theater, inline trivial helpers, or assert real domain branches (default/unknown path, compose rules, silent vs error). If the only way to green Fallow is theater → escalate.
