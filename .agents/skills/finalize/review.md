# Finalize — residual review (step 10)

Last step before **DONE**, after steps 6–9 (`single-caller`, `no-legacy`,
`test-theater`, `comments`) are completed. Do **not** re-run those four scans
here.

## 1. Language ([`language.md`](language.md))

On files in the session diff only:

* Code, tests, comments, CLI I/O, docs, Supabase identifiers → **English**
* Front-end UI copy (`CHANGELOG`, email templates, labels) → **Dutch** (do not
  translate to English)

## 2. Leftover smells

Read the session diff (`git diff HEAD` + untracked) for:

* Debug leftovers (`console.log`, hardcoded secrets, `as any`)
* Local/generated files accidentally unignored or tracked when they belong in
  `.gitignore`
* Docs (`README.md`, `docs/*.md`) describing deleted files, flags, or commands

## Exit

* If code or tests changed here → run full verification from **check** (+
  re-run `test-theater` if tests changed).
* If only docs/comments changed → run `bun run check`.
* When clean → mark step 10 `completed` and output **DONE** with scanned file
  counts from steps 6–10.
