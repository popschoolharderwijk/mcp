# Finalize — no legacy (step 7)

Standalone Progress UI step. Runs after `single-caller` and before
`test-theater` so dead compat paths are removed before pruning tests.

Do **not** add backwards-compatible shims unless the user **explicitly** asked
to keep old callers working.

## Scan

Inspect every changed/added file in the session diff for unsolicited
compatibility layers.

## Reject and fix

* Dual names / parallel keys for the same concept (e.g. sort branches for both
  `student` and `student_name`)
* "Also accept the old name / old shape" fallbacks, deprecated aliases,
  soft-migration wrappers in new or edited code
* Keeping a removed API surface alive "just in case" while introducing the
  current one
* When editing original migrations (user will reset the DB): parallel old keys
  alongside today’s callers

Comments must not narrate the removal either — see [`comments.md`](comments.md).

## Fix

Keep **one current contract**; update **all** callers; delete old branches
unless the user explicitly asked for backwards compatibility. If code/tests
changed, re-verify from **check** before `test-theater`.
