# Check — scope resolution

Resolve the review corpus **before** reading files. Never mix scopes.

Optional `plan <path>` does **not** change which files are in scope — only adds plan-vs-diff comparison (see [`plan.md`](plan.md)).

## Common

```bash
git status --short
git rev-parse --show-toplevel
```

Ignore build junk and secrets (`.env*`, `*.tsbuildinfo`, caches, local dashboards, etc.). Do not review generated noise unless the change intentionally edits it.

## `staged`

```bash
git diff --cached --name-only
git diff --cached
```

Empty index → report **no staged changes** and stop (do not fall through to unstaged).

## `unstaged`

Tracked unstaged:

```bash
git diff --name-only
git diff
```

Non-ignored untracked (include full file contents in the review corpus):

```bash
git status --short
# paths with ?? that are not ignored
```

Empty worktree delta → report **no unstaged changes** and stop.

## `branch`

1. Resolve **base ref** (first hit):
   - `git rev-parse --abbrev-ref @{upstream}` (tracking branch exists)
   - else `origin/main`, `origin/master`, `main`, `master` (first that exists)
   - else ask the user for a base ref
2. `base=$(git merge-base <base-ref> HEAD)`
3. Committed branch delta:

```bash
git log --oneline "$base"..HEAD
git diff --name-only "$base"...HEAD
git diff "$base"...HEAD
```

Prefer three-dot (`$base...HEAD`) for the aggregate PR-shaped diff.

**Dirty worktree:** if `git status --short` is non-empty, note it under **Out of scope** / Scope notes (“worktree dirty; not included — use `unstaged`/`staged`”). Do **not** silently fold uncommitted files into `branch` unless the user said so.

## Intent summary

From the file list + diff (and commit subjects for `branch`), write 1–3 sentences: user-visible behavior and/or structural goal. No changelog fiction.

## Continuation vs scope

Scope still means **one** git corpus (`staged` XOR `unstaged` XOR `branch`). Do not merge scopes into one diff.

When continuation is on ([`continue.md`](continue.md)):

- New findings come only from the **current** scope’s diff (+ untracked for `unstaged`).
- Grading **prior** Findings may **read file contents** (and, if needed, `git show :path` / `HEAD:path`) for paths named in those Accept lines — even if this scope’s hunk does not touch that line.
- Classic loop: prior `/check staged`, fixes sit in `/check unstaged`. Unstaged review must treat those patches as candidate fixes for the staged report’s IDs, then confirm Accept on the **worktree file**.
