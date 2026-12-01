# Finalize — no-legacy (step 7)

Standalone Progress UI step. Runs after `single-caller` and before
`test-theater` so dead compat paths are removed before pruning tests.

Rule: [`.cursor/rules/no-legacy.mdc`](../../../.cursor/rules/no-legacy.mdc).

## Scan

Inspect every changed/added file in the session diff for unsolicited
compatibility layers.

## Reject and fix

* Dual names / parallel keys for the same concept
* "Also accept old name/shape" fallbacks, deprecated aliases, soft-migration
  wrappers
* Keeping a removed API alive "just in case"

## Fix

Keep one current contract; update all callers; delete old branches unless the
user **explicitly** asked for backwards compatibility. If code/tests changed,
re-verify from **check** before `test-theater`.
