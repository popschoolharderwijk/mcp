# Finalize — no diff-narration comments (step 9)

Standalone Progress UI step. Runs after `test-theater` and before
[`language.md`](language.md).

Write comments as if a first-time reader opened the file **today**, with no PR
or chat context. Comments are **English** (see [`language.md`](language.md)).

Add a comment only when it explains **current** behavior or a **standing**
constraint that is not obvious from the code. If the code is clear, omit it.

## Scan

Check **every comment** (and config `#` lines) added or changed in the session
diff.

## Reject and fix

### Diff narration

A comment must **not** teach the reader about the edit you just made. If
deleting the chat/PR history would make the comment pointless or confusing →
rewrite or delete.

* Contrast with an older version: "no longer X", "we used to Y", "instead of Z",
  "after the refactor", "previously…", "fixed by…"
* Negated placement / anti-patterns as the point: "(no localhost on remotes)",
  "don't put X here — belongs in Y"
* Narrating the move: "Moved …", "Extracted …", "Added for …", "Kept in sync…"
* Parenthetical "corrections" that only make sense if you know the bug just fixed
* Documenting what you **removed** or **rejected** (changelog / PR text, not code)

### Pending-work excuses

Never commit comments that document an incomplete state or a future cleanup:

* "until types / after db reset", "temporary", "for now", "TODO/FIXME/HACK",
  "workaround until …", "cast needed until types include…"
* If blocked on DB reset / type regen → **stop and ask the user**; do not land an
  untyped cast plus a sticky note

### Other rejects

* Restating the next line
* Config/noise comments that belong in project docs, not above every usage
* Compatibility-shim narration — that is a [`no-legacy.md`](no-legacy.md) code fix

## Keep

Only **standing invariants**: what is true **now** and why a reader must respect
it. Prefer positive placement ("Local stack uses root `[auth]`") over negated
anti-pattern reminders. Cross-file constraints (mirrors, seed lists) when the
file alone does not show them.

**Smell check:** read the comment without the diff. Sounds like a commit message
or scolding note to a past author? → delete/rewrite. Sounds like a forever rule
for a new teammate? → keep (if non-obvious).

### Examples

```ts
// BAD: documents a diff
// --accent is color-mix(...), not HSL channels (we fixed hover)

// BAD: narrates the edit
// Moved getContrastTextColor into the custom branch only

// BAD: pending-work sticky note
// Untyped until supabase gen types includes app_settings after db reset.

// GOOD: standing invariant (positive, current)
// Local stack (`supabase start`). Each remote sets [remotes.*.auth] for its hosted URLs.

// GOOD: omit — obvious
const kind = resolveAgendaDefaultKind(resource) ?? 'lesson';
```

If any comment changed, run `bun run check` (`bun run fix` if formatting fails, then
`bun run check`) and `bun run check:fallow:audit` before step 10
([`language.md`](language.md)).
