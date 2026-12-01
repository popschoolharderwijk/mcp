# Finalize — remove test theater (step 8)

Standalone Progress UI step. Do **not** skip because `check:ci` passed, and do
**not** merge into `review.md`. Runs after `single-caller` and `no-legacy`.

Rule: [`.cursor/rules/tests.mdc`](../../../.cursor/rules/tests.mdc) ("What to
test"). Also [`fallow.md`](fallow.md).

## Scan

List every `tests/**` file in the session diff (`git diff --name-only HEAD` +
untracked), including tests added/edited to pass Fallow/CRAP.

Read **every** `it`/`test` block in those files and classify: **behavior** vs
**theater**.

## Reject (delete or rewrite)

* Coverage/CRAP paint asserting no real branch or invariant
* CSS/Tailwind class-string-only asserts
* Identity / passthrough / constant return / boolean rename (`true→true`)
* **Dictionary / catalog** — `code→copy`, `mode→path`, `key→label` for every
  `Record` / literal `switch` entry
* **Allowlist round-trips** — `f('light')→'light'` (and the rest of a closed set)
* Tiny exported resolver/`*Helpers` created only so a catalog test can exist
* Pure serialize/parse identity round-trips with no invalid-path assert
* HTML chrome string checks that only prove a static literal is present

**Smell:** every expect is `knownKey → knownKey` or `knownKey → literal from the
same change`, and deleting the test would not hide a broken **rule** → theater.

## Keep (behavior)

* Validation errors, defaults, unknown/fallback paths
* Compose/order rules, silent vs error, detail on/off
* Domain invariants (e.g. closed card without hours ≠ missing estimate)

## Fix & exit criteria

1. Delete theater tests; unexport or inline helpers that lose their only caller.
2. Run touched test files (`bun test path/to/file.test.ts`).
3. If code or tests changed, run full verification from **check** before step 9.
4. Record in your final summary: exact test files scanned + theater count removed.
