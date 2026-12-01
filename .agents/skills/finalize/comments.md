# Finalize — diff-narration comments (step 9)

Standalone Progress UI step. Runs after `test-theater` and before residual
[`review.md`](review.md).

Rule: [`.cursor/rules/comments.mdc`](../../../.cursor/rules/comments.mdc).

## Scan

Check **every comment** (and config `#` lines) added or changed in the session
diff.

## Reject and fix

* Diff narration: contrasts with the past ("no longer", "used to", "instead of",
  "after refactor", "fixed…"), negated placement ("don't put X here"), commit/PR
  notes
* Pending-work excuses: "until types / after db reset", "temporary", "for now",
  "TODO/FIXME/HACK", "workaround until …" (fix properly or escalate for DB reset)

## Keep

Only **standing invariants**: what is true now and why a first-time reader needs
it. If deleting PR/chat context makes the comment confusing → delete or rewrite.

If any comment changed, run `bun run check` (`bun run fix` if formatting fails)
before step 10.
