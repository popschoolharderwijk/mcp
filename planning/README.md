# Planning (Trello → dashboard)

Internal tooling: turn a local Trello board export into sanitized planning data and a Chart.js dashboard.

## Workflow

1. Export the board from Trello as JSON and save it as `planning/trello.json` (gitignored).
2. Set `hoursPerWeek`, `trackedLists`, optional `listMilestones` (e.g. Release backlog → release), and milestone dates in `planning/settings.json`.
3. Generate:

```bash
bun run planning
```

4. Open `planning/dashboard.html` in a browser.
5. Click the generated date to open older daily snapshots (one entry per UTC day; same-day regenerate overwrites that day).
6. Commit `settings.json` and the TypeScript under `planning/`. Generated outputs stay local (gitignored): `planning.json`, `history.json`, `archives.json`, `dashboard.html`. **Do not commit** `trello.json` (emails and other board metadata).

## Rules

- Hours come from card labels matching `^(\d+)u$` (e.g. `1u`, `8u`).
- A milestone is an **open** list whose name starts with `X.Y.Z` (e.g. `1.7.0 (Proeflessen etc)`), or with a configured settings milestone id (e.g. `test`, `release`). Open `X.Y.Z` lists that are not in `settings.json` `milestones` make `bun run planning` fail.
- Cards on `Needs Verification…` are skipped (programmer-done, still awaiting review — not capacity). Cards archived on a milestone/mapped list stay on that list's milestone.
- Dashboard shows total burndown plus a separate burndown chart per milestone with `burndown: true` (default). Set `"burndown": false` to hide only that chart. Set `"hidden": true` to omit a milestone from tables/charts while still using its date as a window/annotation anchor (e.g. finished `1.6.0`).
- Settings milestones without a matching list still appear (0 hours) so roadmap dates show up.
- Burndown ends at milestone id `release` (fallback: latest dated milestone); all milestone dates are marked on the main chart.
- Burndown “Resterend” is a straight solid line burning `hoursPerWeek` (total and per milestone). “Gewenst” is a dashed line from current remaining to 0 at that chart’s end milestone. Actual snapshots are “Werkelijk” points. If capacity remaining is still above 0 at release, the end date is not feasible.
- Only milestones + `trackedLists` + `listMilestones` from settings count; other open lists are ignored.
- `trackedLists` (e.g. Backlog) show in the table but do **not** count toward remaining hours, capacity totals, or burndown.
- `listMilestones` maps a Trello list name to a milestone id (Release backlog hours count toward `release`).
- Closed lists (and their cards) are skipped.
- Card titles can still be sensitive; prefer aggregates-only commits if needed.

## Files

| File             | Commit? | Role                                                     |
| ---------------- | ------- | -------------------------------------------------------- |
| `trello.json`    | No      | Raw Trello export                                        |
| `settings.json`  | Yes     | Capacity, tracked lists, milestone dates                 |
| `planning.json`  | No      | Sanitized tasks + aggregates                             |
| `history.json`   | No      | Daily remaining snapshots (burndown)                     |
| `archives.json`  | No      | Daily number snapshots (layout rebuilt on each generate) |
| `dashboard.html` | No      | Chart.js pie / bar / burndown + day picker               |
