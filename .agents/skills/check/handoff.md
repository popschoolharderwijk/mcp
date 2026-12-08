# Check — agent handoff output

The report must be usable as **paste input** for a follow-up **coding** agent that **implements the Tasks**. Humans read caveman; the handoff block must be **self-contained, imperative, unambiguous**.

## Recipient contract (critical)

When a user pastes an `agent-handoff` block (or a full `/check` report that ends with one):

| Recipient must | Recipient must NOT |
|----------------|--------------------|
| **Implement** every item under `## Tasks` (or stop if `Tasks: none`) | Re-run `/check` / this skill |
| Treat a non-empty Tasks list as a **fix brief** | Re-grade Findings or emit another handoff |
| Stop immediately when `Status: clean` / `Tasks: none` | Ask whether to “check again” unless the user said `/check` |

Only the user invoking `/check …` (or explicit “re-check / continue check”) runs this skill. A pasted handoff alone = **fix mode** (or **noop** if clean).

## Two handoff sizes

**Pick by remaining work, not by how long the review was.**

| Situation | Handoff |
|-----------|---------|
| **No actionable Tasks** (verdict `ship` / continuation cleared all IDs including nits) | **Short** — see below |
| **One or more Tasks** remain (including open `nit` findings) | **Full** — see below |

Humans scanning a clean check should see **Tasks: none** in the first few lines — never bury that under Resolved/Constraints walls.

---

## Short handoff (no work)

Use when `## Tasks` would be empty. **Hard cap ~6 lines.** No Constraints, no Resolved list, no Do-not-touch, no ACTION banner.

````markdown
```agent-handoff
# Agent handoff from /check
Status: clean
Scope: <staged|unstaged|branch>
Verdict: ship
Tasks: none
```
````

`ship-with-nits` is for the **human Verdict** / full handoff when remaining Tasks are only `nit` severity — those nits still appear under `## Tasks` and must be fixed. Never use short handoff while any nit Task remains.

Optional one-liner only if useful for the next `/check continue` (still keep the block tiny):

```text
Fixed: F1, F2, F3
```

Do **not** paste evidence paragraphs, constraint bullets, or “None — no agent work” essays.

---

## Full handoff (work remains)

Open with the ACTION banner so the next agent cannot misread intent:

````markdown
```agent-handoff
# Agent handoff from /check
# ACTION: FIX THE TASKS BELOW — do not re-run /check

Scope: <staged|unstaged|branch>
Prior scope: <staged|unstaged|branch|none>
Verdict: <ship|ship-with-nits|revise>
Plan: <path|none>

## Tasks
1. [F1][blocker] path/to/file.ts — <imperative action>. Accept: <…>
2. [F2][should-fix] path — <action>. Accept: <…>
3. [F3][nit] path — <action>. Accept: <…>

## Do not touch
- <truly out-of-scope paths / intentional non-goals, or “—”>
```
````

Keep full handoffs **task-first**: Tasks near the top. Drop Resolved/Constraints walls unless a constraint is non-obvious for a Task. Default constraints (no `/check`, no drive-by, no commit) are implied by this skill — repeat only if needed for a specific Task.

### Rules for full handoff text

1. **Self-contained** — next agent needs no chat history for the Tasks.
2. **Imperative tasks** — each item = one concrete change (“Do X in `path`”). No “consider” / “might”.
3. **Stable IDs** — `F1`/`P1` match Findings / Plan fit; continuation **keeps** prior IDs.
4. **Files first** — every task lists exact repo paths (and approximate line if known).
5. **Acceptance** — one line per task.
6. **Order** — `blocker` → `should-fix` → plan Missing/Deviant → `nit`.
7. **Always include nits** — every open `nit` Finding/Plan gap is a Task. Next agent must fix nits too. Do **not** park nits under `Do not touch`. Prefer few sharp nits over a flood (see lenses), but once reported they ship in the handoff.
8. **Language** — English handoff; human report stays user-language caveman.
9. **`/check` does not edit** — full handoff orders the *next* agent to edit.

## Finding record (in the human report, not the short handoff)

```markdown
- **F1** `blocker` `bugs` — `src/foo.ts:12`
  - Problem: <what is wrong now>
  - Action: <imperative fix>
  - Accept: <observable done condition>
```

Plan gaps: same shape with `P1` / `plan-missing` / `plan-deviant`.

## Always emit a fence

Every `/check` ends with an `agent-handoff` fence — **short** if clean, **full** if Tasks remain.

### First check

Short if no findings/tasks; full if Tasks exist (`Prior scope` only needed in full when relevant).

### Continuation ([`continue.md`](continue.md))

- Grade prior IDs in the **human** Prior findings table.
- Handoff **Tasks** = only remaining `open` / `partial` / `blocked` + new actionable findings.
- If all prior IDs `fixed` and no new Tasks → **short** handoff (`Status: clean`, optional `Fixed: F1, F2`).
- Do not reopen a `fixed` ID unless this scope regresses it.
