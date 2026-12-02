# Finalize — language (step 10)

Standalone Progress UI step. Runs after `comments` and before
[`leftovers.md`](leftovers.md). Do **not** fold into leftovers.

## Scan

Check **every** changed/added file in the session diff (`git diff --name-only HEAD`
\+ untracked): identifiers, `describe`/`it` strings, comments, CLI strings, docs,
and schema names touched this run.

| Surface | Language |
|---------|----------|
| File names, code, tests, comments, CLI tools (I/O + code), project docs (`./docs/`, README) | **English** |
| Supabase: tables, columns, RPCs, indexes, policies, migration filenames | **English** |
| Front-end UI (labels, buttons, errors, placeholders, user-facing copy, `CHANGELOG.md`, HTML email templates for users) | **Dutch** |

## Reject and fix

* Dutch (or other non-English) in test names, code comments, helpers, CLI output,
  or project docs — including quoted UI chart/series names inside `it()` /
  comments (use English domain terms: e.g. capacity remaining, actual, desired)
* English UI copy in front-end labels/buttons/errors that should stay Dutch

Do not scan or edit unrelated files solely for language cleanup. Do **not**
translate front-end UI copy to English.

## Exit

* If code or tests changed → full verification from **check**; re-run later
  post-gate steps affected
* If only docs/comments changed → `bun run check` (`bun run fix` if formatting
  fails, then **check**)
* Record in final summary: files scanned + language fixes applied
