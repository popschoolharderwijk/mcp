---
name: check
description: >
  Read-only review of git changes for code quality, modern UI design, bugs,
  code bloat, and test theater. Always runs in caveman mode. Requires scope
  staged|unstaged|branch. Optional: plan <path> to verify that plan against the
  scoped diff (e.g. /check staged plan ./plans/foo.md). Optional continuation:
  after /check staged and fixes, /check unstaged re-grades prior Findings using
  worktree file contents (not only the new hunk). Emits an agent-handoff block
  pasteable as a FIX brief for a follow-up coding agent (implement Tasks — do not
  re-run /check on paste alone). Use when the user says /check, asks to review
  staged/unstaged/branch changes, wants plan-vs-diff verification, or re-checks
  after fixing reported issues. Not a project lint script (do not confuse with
  Biome/`bun run check`/etc.).
---

# Check

Read-only review. **Do not** edit, stage, commit, or “fix while reviewing”
unless the user explicitly asks after the report.

**Handoff ≠ re-check:** the closing `agent-handoff` block is for a **coding** agent
to **fix** `## Tasks`. Pasting that block alone must not trigger this skill —
only an explicit `/check …` (or “re-check”) does. See [`handoff.md`](handoff.md).

## Load once (mandatory)

1. **Caveman** — read and follow [`.agents/skills/caveman/SKILL.md`](../caveman/SKILL.md) for the **whole run** (default **full**). Status + human sections stay caveman. Off only if user says `stop caveman` / `normal mode` mid-run.
2. **Lenses** — read [`lenses.md`](lenses.md) once.
3. **Scope** — read [`scope.md`](scope.md) once before resolving the diff.
4. **Handoff** — read [`handoff.md`](handoff.md) once; every report must end with a valid `agent-handoff` fence.
5. **Continue** — read [`continue.md`](continue.md) once; if a prior `/check` handoff exists in this chat (or user pasted one), run **continuation** unless user said `fresh`.
6. **Plan** (only if `plan` arg present) — read [`plan.md`](plan.md) once before comparing.

Do not start git inspect or review until caveman + handoff skills/docs are loaded.

## Arguments

### Scope (required)

| Invocation | Scope |
|------------|--------|
| `/check staged` | Index vs `HEAD` only (`git diff --cached`) |
| `/check unstaged` | Worktree vs index: unstaged tracked + non-ignored untracked |
| `/check branch` | Full branch delta vs merge-base (committed); see [`scope.md`](scope.md) |

Missing/unknown scope → **ask once** (`staged` / `unstaged` / `branch`). Do not guess.

### Continuation (optional keyword; often automatic)

| Invocation | Effect |
|------------|--------|
| `/check unstaged` after a prior `/check` in this chat | **Continuation** — grade prior F#/P# against current files + review this scope ([`continue.md`](continue.md)) |
| `/check staged continue` | Same, explicit |
| `/check unstaged fresh` | Ignore prior handoff; normal single-scope review |

Default: if prior handoff/Findings exist in chat (or pasted), **continue**. Only `fresh` / `from scratch` / `ignore prior` turns that off.

### Plan (optional)

| Invocation | Effect |
|------------|--------|
| `/check staged plan ./plans/X.md` | Same staged review **plus** verify plan `./plans/X.md` vs that diff |
| `/check unstaged plan <path>` | Unstaged review + plan fit |
| `/check branch plan <path>` | Branch review + plan fit |

Parse order: `/check <scope> [fresh|continue] [plan <path>] [custom focus…]`.

- `plan` without path → **ask once** for path.
- Path missing/unreadable → stop; do not invent plan.
- Plan mode **adds** Plan fit; five quality lenses still run.

Custom focus notes stay **Custom focus**; they do not replace lenses or plan fit.

## Workflow

1. **Detect continuation** — [`continue.md`](continue.md). Load prior Findings / `agent-handoff` from this chat or user paste (unless `fresh`).
2. **Resolve scope** — [`scope.md`](scope.md). File list, aggregate diff, short intent.
3. **Resolve plan** (if any) — [`plan.md`](plan.md).
4. **UI slice** — if UI in diff, run **modern-web-guidance** first ([skill](../modern-web-guidance/SKILL.md)). Skip pure backend/SQL/config/tests-only.
5. **Test theater** — if tests in scope, apply [`lenses.md`](lenses.md) §5 (use repo test-theater doc if present).
6. **Repo conventions** — infer from neighbors + any local agent rules; do not invent another repo’s policy.
7. **Static analysis (optional)** — if the repo has a cheap analyzer, use as signal only; not a gate.
8. **Prior IDs** (continuation) — for each prior task, read **current worktree files** and mark `fixed` / `partial` / `open` / `blocked`. Do not require the fix to appear only as a hunk in this scope.
9. **Plan fit** (if any) — Done / Missing / Extra / Deviant.
10. **Report** — human caveman sections + Prior findings (if continuation) + **Findings with IDs** + mandatory **`agent-handoff`** fence ([`handoff.md`](handoff.md)). No code changes.

## Lenses (all mandatory)

Details: [`lenses.md`](lenses.md).

1. Code quality  
2. Modern UI design (or N/A)  
3. Bugs  
4. Code bloat  
5. Test theater (or N/A)  

Plan present → also **Plan fit**.  
Continuation → also **Prior findings** grading.

## Report format

Human parts: caveman, in the **user’s language**.  
**Findings records + `agent-handoff` block: English**, structured — see [`handoff.md`](handoff.md).

```markdown
# Check (`<staged|unstaged|branch>`[, continue|fresh][, plan])

**Scope:** <one line>
**Intent:** <1–3 fragments>
**Plan:** <path or —>
**Continuation:** <prior scope + ID count, or fresh/—>
**Custom focus:** <or —>

## Verdict
<ship | ship-with-nits | revise> — <why>
Plan: <plan-covered | plan-gaps | plan-mismatch | n/a>

## Prior findings
<!-- omit if not continuation -->
| ID | Status | Evidence |
|----|--------|----------|
| F1 | fixed | … |

## Plan fit
<!-- omit if no plan -->
**Plan intent:** …
### Done
- …
### Missing
- **P1** `should-fix` `plan-missing` — …
  - Problem: …
  - Action: …
  - Accept: …
### Extra
- …
### Deviant
- **P2** `should-fix` `plan-deviant` — …
  - Problem: …
  - Action: …
  - Accept: …

## Findings
### Bugs
- **F1** `blocker` `bugs` — `path:line`
  - Problem: …
  - Action: …
  - Accept: …

### Code quality
- …

### Code bloat
- …

### Modern UI design
- …   <!-- or None — no UI -->

### Test theater
- …   <!-- or None — no tests -->

## Solid
- <optional 1–3>

## Out of scope
- …

```agent-handoff
…
```
```

Empty finding section → `None`. Always emit `agent-handoff`.

**Handoff length:** if no actionable Tasks → **short** clean block only (`Status: clean` / `Tasks: none`, ~6 lines). If Tasks remain → **full** task-first block. Never dump Resolved/Constraints walls on a clean check — see [`handoff.md`](handoff.md).

On continuation: **Findings** = new issues in this scope + still-open priors restated (or point at Prior findings table). Do not drop open priors from a **full** handoff Tasks list; if none remain, use the **short** handoff.

## Hard rules

1. **Caveman** for human voice; **English structured handoff** for agent input.
2. Review **only** resolved scope for *new* findings — but continuation may **read** any path named by a prior Accept line to grade that ID.
3. Plan compare uses **same** scope only.
4. **No edits** (including plan file).
5. No green-gate / full CI claims unless asked.
6. No Bugbot/security-review unless user named them.
7. Few sharp findings > nit flood — but **every reported nit is a handoff Task** (fix agent must fix nits too; never park under `Do not touch`).
8. **`/check` ≠ project lint scripts** — do not run the repo’s lint/CI scripts just because the name matches.
9. Handoff must be paste-ready: short when clean; full when Tasks remain (task-first, IDs match Findings/Plan fit, including nits).
10. **Continuation default** — prior `/check` in chat ⇒ re-grade those IDs (including nits); `fresh` to opt out. Fixes in `unstaged` after a `staged` review count toward prior Accept.
