# Finalize — no test theater (step 8)

Standalone Progress UI step. Do **not** skip because `check:ci` passed, and do
**not** merge into `leftovers.md`. Runs after `single-caller` and `no-legacy`.

Also see [`fallow.md`](fallow.md) (CRAP playbook).

Tests exist to lock **behavior**. Coverage, CRAP, or Fallow scores are **never**
a reason to add a test. A reader must learn something the type signature does
not already say.

**Hard stop before writing/keeping a test:** If the implementation is a
`Set`/`Record`/`===` allowlist, a one-line ternary, or `switch` of return
literals — do **not** extract it and do **not** unit-test every accepted value.
Lower CRAP by simplifying the code (or escalate).

## Scan

List every `tests/**` file in the session diff (`git diff --name-only HEAD` +
untracked), including tests added/edited to pass Fallow/CRAP.

1. Grep added/changed test lines (`git diff HEAD -- tests/`) for hard-rule violations:
   * `.skip`, `.only`, `.todo`
   * Conditional logic in tests (`if (`, ternary `? :` inside `expect`/test body)
   * Range assertions (`toBeGreaterThan`, `toBeLessThan`, `toBeGreaterThanOrEqual`, `toBeLessThanOrEqual`)
2. Read **every** `it`/`test` block in those files and classify: **behavior** vs **theater**.
3. **Sabotage check** per new/modified `it`: *"If I comment out the production branch or return a static literal, would this test still pass?"* If yes → fake/tautological test; delete or rewrite.

## Reject (delete or rewrite)

* Coverage/CRAP paint asserting no real branch or invariant
* Tests that only prove a function exists, returns input unchanged, or returns a
  hardcoded constant with no branch under test
* Identity / passthrough / constant return / boolean rename (`true→true`)
* Single-property getters / constant returners
* CSS/Tailwind class-string-only asserts
* **Dictionary / catalog** — `code→copy`, `mode→path`, `key→label` for every
  `Record` / literal `switch` entry (no rule beyond the table)
* **Allowlist round-trips** — `f('light')→'light'` (and the rest of a closed set)
* Tiny exported resolver/`*Helpers` created only so a catalog test can exist
* One shallow happy-path on a complex helper while real branches stay unasserted
* Pure serialize/parse identity round-trips with no invalid-path assert
* HTML chrome string checks that only prove a static literal is present

**Smell:** every expect is `knownKey → knownKey` or `knownKey → literal from the
same change`, and deleting the test would not hide a broken **rule**
(unknown→default, compose/forward, silent vs error) → theater.

## Keep (behavior)

* Validation errors, defaults, unknown/fallback paths
* Compose/order rules, silent vs error, detail on/off
* Domain invariants (e.g. closed card without hours ≠ missing estimate)
* Decision rules that would still matter after inlining the helper

## Fix & exit criteria

1. Delete theater tests; unexport or inline helpers that lose their only caller
   (see [`single-caller.md`](single-caller.md)).
2. Prefer deleting a trivial helper (+ its test) over adding theater to green
   Fallow.
3. Run touched test files (`bun test path/to/file.test.ts`).
4. If code or tests changed, run full verification from **check** before step 9.
5. Record in your final summary: exact test files scanned + theater count removed.
