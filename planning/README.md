# Planning (Trello → dashboard)

Internal tooling: turn a Trello board into sanitized planning data and a Chart.js dashboard.

## Workflow

1. Set `hoursPerWeek`, `burndownEnd` (milestone id for the main burndown end), required `bugs` (Trello list name), optional `backlog`, optional `listMilestones` (e.g. Release backlog → release), and milestone dates in `planning/settings.json`.
2. Load the board (default = Trello API login):

```bash
# Default / explicit: TRELLO_KEY, TRELLO_TOKEN, TRELLO_BOARD_ID under $SECRETS_PATH/.env
# Board id may be the short link (e.g. P6oOOIEK) or the full id.
bun run planning
bun run planning --login

# Manual board export (path required; gitignored if under planning/)
bun run planning --json trello.json
bun run planning --json path/to/export.json
```

3. Open `planning/dashboard.html` in a browser.
4. Use the generated-date dropdown to switch older daily snapshots (one entry per UTC day; same-day regenerate overwrites that day).
5. Commit `settings.json`, `archive.json`, and the TypeScript under `planning/`. Local-only (gitignored): `dashboard.html`. **Do not commit** `trello.json` (emails and other board metadata).

### `--login` credentials

Put these in `$SECRETS_PATH/.env` (Bun preload via root `.env` → `SECRETS_PATH`):

| Variable          | Source                                                                 |
| ----------------- | ---------------------------------------------------------------------- |
| `TRELLO_KEY`      | Trello Power-Up / app API key page                                     |
| `TRELLO_TOKEN`    | “Generate a token” on that same page (read access is enough)           |
| `TRELLO_BOARD_ID` | Board short link from the URL (`trello.com/b/P6oOOIEK/…`) or full `id` |

You do **not** need OAuth 2.0 Public/Confidential app settings for this script.

## Rules

- Hours come from card labels matching `^(\d+)u$` (e.g. `1u`, `8u`).
- A milestone is an **open** list whose name starts with `X.Y.Z` (e.g. `1.7.0 (Proeflessen etc)`), or with a configured settings milestone id (e.g. `test`, `release`). Open `X.Y.Z` lists that are not in `settings.json` `milestones` make `bun run planning` fail.
- Open cards on `Needs Verification (X.Y.Z)` (or `(test)` / `(release)`) count as **done** for that milestone (in review). Archived cards on that NV list go to the **previous** settings milestone by date (e.g. hidden `1.6.3` before `1.7.0`) so old history does not inflate the current release; if there is no prior milestone they are skipped. To keep done hours on `X` after sign-off, move the card back to the `X` list then archive. Cards archived on a milestone/mapped list stay on that list's milestone, even when that list is closed.
- Dashboard shows total burndown plus a separate burndown chart per milestone with `burndown: true` (default). Set `"burndown": false` to hide only that chart. Set `"hidden": true` to omit a milestone from tables/charts while still using its date as a window/annotation anchor (e.g. finished `1.6.0`).
- Settings milestones without a matching list still appear (0 hours) so roadmap dates show up.
- Main burndown ends at `burndownEnd` from settings (fallback: latest dated milestone); all milestone dates are marked on the main chart.
- Capacity remaining burns `hoursPerWeek` from the latest actual point once that chart’s period has started (main: always; per milestone: only if the latest snapshot is on/after the window start — otherwise from the window start). Desired is the optimal path from the first snapshot (main) or milestone window start to 0 at that chart’s end. Actual is the yellow line of daily snapshots. If capacity remaining is still above 0 at the burndown end, the end date is not feasible.
- Only milestones + required `bugs` + optional `backlog` + `listMilestones` from settings count; other open lists are ignored.
- `bugs` (e.g. `"Bugs / requests"`) is a separate table / `archive.json` row and **does** count toward open hours, capacity totals, and the main burndown.
- `backlog` (e.g. `"Backlog"`) is optional; it shows as a separate muted row and does **not** count toward capacity or burndown.
- `listMilestones` maps a Trello list name to a milestone id (Release backlog hours count toward `release`).
- Closed lists: open cards on them are skipped; archived cards still count toward that list's milestone.
- Card titles can still be sensitive; prefer aggregates-only commits if needed.

## Files

| File             | Commit? | Role                                                                                                            |
| ---------------- | ------- | --------------------------------------------------------------------------------------------------------------- |
| `trello.json`    | No      | Optional raw Trello export for `--json`                                                                         |
| `settings.json`  | Yes     | Capacity, burndown end, required bugs + optional backlog list names, milestone dates / labels / burndown+hidden |
| `archive.json`   | Yes     | Daily aggregates by milestone id (tables + burndown); one entry per UTC day from `at`                           |
| `dashboard.html` | No      | Chart.js pie / bar / burndown + day picker                                                                      |
