# Check — agent handoff output

The report must be usable as **paste input** for a follow-up coding agent. Humans read caveman; the handoff block must be **self-contained, imperative, unambiguous**.

## Rules for agent-ready text

1. **Self-contained** — next agent needs no chat history. Include scope kind, plan path (if any), continuation/prior scope, and constraints.
2. **Imperative tasks** — each item = one concrete change (“Do X in `path`”). No “consider”, “might”, “we should”.
3. **Stable IDs** — `F1`, `F2`, … for findings; `P1`, `P2`, … for plan gaps/deviants. Same IDs in Findings / Plan fit / Prior findings and in Handoff. Continuation **keeps** prior IDs (`F1` stays `F1`).
4. **Files first** — every task lists exact repo paths (and symbol line if known).
5. **Acceptance** — one line per task: how to know it’s done.
6. **Order** — `blocker` → `should-fix` → plan `Missing`/`Deviant` → `nit` / plan `Extra` (only if action requested).
7. **Skip nits in handoff by default** — include `nit` only if verdict is not `ship` solely because of nits, or user custom focus asked for polish.
8. **Language** — Handoff block in **English** (best for coding agents). Rest of report stays user-language caveman.
9. **No edits claim** — handoff tells the *next* agent what to do; this skill still makes no edits.

## Finding record (every non-empty finding)

Use this shape in Findings (and Plan fit items that need work):

```markdown
- **F1** `blocker` `bugs` — `src/foo.ts:12`
  - Problem: <what is wrong now>
  - Action: <imperative fix>
  - Accept: <observable done condition>
```

Plan gaps:

```markdown
- **P1** `should-fix` `plan-missing` — plan item “<name>”
  - Problem: no evidence in scoped diff
  - Action: <implement per plan in paths…>
  - Accept: <plan item satisfied>
```

## Handoff block (always emit)

End the report with a fenced block **exactly** titled `agent-handoff` so it can be copied whole:

````markdown
```agent-handoff
# Agent handoff from /check

Scope: <staged|unstaged|branch>
Prior scope: <staged|unstaged|branch|none>
Continuation: <yes|fresh|none>
Plan: <path|none>
Verdict: <ship|ship-with-nits|revise>
Plan verdict: <plan-covered|plan-gaps|plan-mismatch|n/a>

Constraints:
- Stay inside scoped files unless a task explicitly names another path
- Continuation: verify Accept on current worktree files for prior IDs
- Do not expand into drive-by refactors
- Follow this repo’s existing conventions (neighbors + local agent rules); no unsolicited shims
- Do not commit unless user asks

## Resolved this pass
- <None — first check / fresh / nothing newly fixed>
- <or [F1] fixed — one-line evidence>

## Tasks (in order)
1. [F1][blocker] path/to/file.ts — <imperative action>. Accept: <…>
2. [P1][should-fix] — <imperative action>. Accept: <…>

## Do not touch
- <nit-only items omitted, or “—”>
```
````

If zero tasks: still emit the block with `## Tasks` → `None — no agent work`.

### First check

`Prior scope: none`, `Continuation: none`, `Resolved this pass: None`.

### Continuation ([`continue.md`](continue.md))

- `Continuation: yes`, `Prior scope:` from the earlier handoff.
- **Resolved this pass** — every prior ID now `fixed` (with one-line evidence), or `None`.
- **Tasks** — only remaining `open` / `partial` / `blocked` priors + **new** actionable findings. Keep original IDs.
- Do not reopen a `fixed` ID unless this scope **regresses** it (new finding or revive with evidence).
- Drop the “Continuation: verify Accept…” constraint line only when `Continuation` is `none` or `fresh` (optional tidy; keeping it is fine).
