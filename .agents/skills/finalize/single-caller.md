# Finalize — no single-caller modules (step 6)

Standalone Progress UI step. Runs first after the four gates so module merges
happen before test-theater and comment cleanup.

Rule: [`.cursor/rules/no-single-caller-modules.mdc`](../../../.cursor/rules/no-single-caller-modules.mdc).

## Scan

Check every new or moved module in the session diff (`git diff --name-only HEAD`
\+ untracked files).

## Reject and fix

* New helper/component file imported by only **one** non-test module (tests do
  not count as a second caller)
* Thin re-export stub left after an extract
* One-off pure helper split into `*Helpers.ts` just to shrink the caller or
  paint coverage

## Fix

Move the named function / local component into the calling file, update imports,
and delete the unused file. Re-verify from **check**.

**Check:** *How many non-test files import this?* If `1` → inline into caller.
