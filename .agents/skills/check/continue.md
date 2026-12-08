# Check — continuation (re-check after fixes)

Typical loop: `/check staged` → user/agent fixes → `/check unstaged` (or another scope). The second run must **not** pretend the first report never happened.

## When continuation is on

**On by default** when any of these is true:

1. This chat already has a prior `/check` report with Findings IDs and/or an `agent-handoff` block.
2. The user pastes an `agent-handoff` (or Findings list) into the message.
3. The user says `continue` / `again` / `recheck` (or the same intent in their language).

**Off** only when the user says `fresh` / `from scratch` / `ignore prior` (or the same intent in their language) — then do a normal single-scope review and do not grade old IDs.

If prior handoff exists and user did **not** say fresh → **continuation mode**. Do not ask whether to continue.

## What “fix evidence” looks like

Fixes for a staged review often land as **unstaged** (or partially staged) edits on the same paths. Continuation must:

| Look at | Why |
|---------|-----|
| **Scoped diff** (this invocation’s scope) | New regressions, drive-bys, leftover theater; where the fix patch lives |
| **Prior handoff tasks / Findings** | Grade each old ID |
| **Current file contents** on disk for paths named in prior tasks | Accept lines are about resulting code, not whether the bug hunk appears in this scope’s diff |

Do **not** mark a prior finding `open` only because the unstaged diff does not re-show the buggy lines. If the worktree file now meets **Accept**, it is `fixed` even when this scope is `unstaged` and the original issue was reported under `staged`.

Still resolve and label the **current** scope normally ([`scope.md`](scope.md)). Continuation **adds** prior-ID grading; it does not merge git scopes into one diff.

## Grade every prior ID

For each prior `F#` / `P#` that had an Action (nits omitted from handoff stay omitted unless user asked polish):

| Status | Meaning |
|--------|---------|
| `fixed` | Accept is met in current worktree (read the file; cite brief evidence) |
| `partial` | Some Action done, Accept not fully met |
| `open` | Still fails Accept |
| `blocked` | Cannot verify (missing file, needs runtime, etc.) — say what blocks |

Keep **stable IDs** from the prior report (`F1` stays `F1`). Do not renumber fixed items away — list them under Prior findings.

## New findings this run

Run the normal lenses on the **current** scope. Assign **new** IDs continuing after the highest prior F/P number (e.g. prior ended at `F4` → next is `F5`), or use a fresh `F1…` series only on `fresh` runs.

Flag:

- Regressions introduced by the fix diff
- Incomplete fixes (`partial` / still `open` priors)
- Unrelated drive-by in the new scope

## Report additions (continuation only)

After **Verdict**, add:

```markdown
## Prior findings
| ID | Status | Evidence |
|----|--------|----------|
| F1 | fixed | … |
| F2 | open | … |
| P1 | partial | … |

**Prior scope:** <staged|unstaged|branch> (from earlier handoff)
**This scope:** <staged|unstaged|branch>
```

Verdict must reflect **remaining** `open`/`partial`/`blocked` priors **plus** new findings — not “ship” only because the unstaged patch looks small.

## Handoff on continuation

Emit `agent-handoff` as usual ([`handoff.md`](handoff.md)):

- `## Tasks` = only **remaining** work (`open` / `partial` / `blocked` priors + new actionable findings)
- Add `## Resolved this pass` listing `fixed` IDs (one line each) so a later `/check` can see what already cleared
- `Constraints` may note: `Continuation of prior /check; prefer fixing remaining IDs before new drive-bys`

If everything prior is `fixed` and there are no new tasks → Tasks: `None — no agent work` and Verdict `ship` / `ship-with-nits` as appropriate.
