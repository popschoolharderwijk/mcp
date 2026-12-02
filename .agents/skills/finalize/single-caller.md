# Finalize — no single-caller (step 6)

Standalone Progress UI step. Runs first after the four gates so module merges
happen before test-theater and comment cleanup.

Do **not** create a new file for code that only one module imports. Keep the
logic as a **named function or local component in the calling file**. The
function stays a function — only the file boundary goes away.

## Scan

Check every new or moved module in the session diff (`git diff --name-only HEAD`
\+ untracked files).

## Reject and fix

* Helper/component file imported by only **one** non-test module (tests do
  **not** count as a second caller)
* Thin UI wrapper (`.tsx`) used by exactly one parent only to shrink the parent
* Thin re-export stub left after an extract
* One-off pure helper split into `*Helpers.ts` just to shrink the caller or
  paint coverage

## Allowed (do not merge)

* Module with **two or more** real (non-test) importers
* Substantial feature / screen-level component that is a clear ownership
  boundary even with one parent today
* `useX` hook file paired with its UI when the hook owns state/effects
* Entry points and package/public surfaces

## Fix

1. Move the named function/component into the calling file (non-exported local
   unless it must be exported).
2. Update imports.
3. Delete the unused file.
4. Do **not** leave a re-export stub “for compatibility”.
5. Re-verify from **check**.

**Check:** *How many non-test files import this?* If `1` → inline into caller.

### Example

```ts
// BAD — own file, only RegistrationIcon imports it
// registrationIconKey.ts
export function isActivationKey(key: string): boolean {
  if (key === 'Enter') return true;
  return key === ' ';
}

// GOOD — same function, in the caller
// RegistrationIcon.tsx
function isActivationKey(key: string): boolean {
  if (key === 'Enter') return true;
  return key === ' ';
}
```
