import { formatDateTimeLongYear, formatDbDateLongYear, formatDbDateYear } from '../src/lib/date/date-format';
import type {
	DashboardArchiveDay,
	DashboardArchiveFile,
	HistoryFile,
	PlanningFile,
	PlanningMilestone,
	PlanningTrackedList,
} from './mergeHelpers';
import { historyThroughDate, planningFromDashboardArchiveDay } from './mergeHelpers';

type CapacityBurndownPoint = {
	date: string;
	capacityRemaining: number;
};

type DesiredBurndownPoint = {
	date: string;
	desiredRemaining: number;
};

type ChartBucket = {
	label: string;
	remainingHours: number;
	doneHours: number;
};

/** Visible milestone remaining/done for charts (tracked lists are informational only). */
export function buildChartBuckets(input: { milestones: ReadonlyArray<PlanningMilestone> }): ChartBucket[] {
	return input.milestones
		.filter((milestone) => !milestone.hidden)
		.map((milestone) => ({
			label: milestone.id,
			remainingHours: milestone.remainingHours,
			doneHours: milestone.doneHours,
		}));
}

type BurndownMilestoneMarker = {
	id: string;
	label: string;
	date: string;
};

type MilestoneBurndownWindow = {
	id: string;
	startDate: string;
	endDate: string;
};

/** Prefer the configured end milestone (release); otherwise the latest dated milestone. */
export function findBurndownEndDate(
	milestones: ReadonlyArray<{ id: string; date: string | null }>,
	endMilestoneId: string,
): string | null {
	const end = milestones.find((milestone) => milestone.id === endMilestoneId && milestone.date !== null);
	if (end?.date) {
		return end.date;
	}

	const dated = milestones
		.map((milestone) => milestone.date)
		.filter((date): date is string => typeof date === 'string')
		.sort((a, b) => a.localeCompare(b, 'en'));
	return dated[dated.length - 1] ?? null;
}

type MilestoneMarkerSource = {
	id: string;
	listName: string;
	date: string | null;
	burndown?: boolean;
	hidden?: boolean;
};

function toSortedDatedMarkers(
	milestones: ReadonlyArray<MilestoneMarkerSource>,
	include: (milestone: MilestoneMarkerSource & { date: string }) => boolean,
): BurndownMilestoneMarker[] {
	return milestones
		.filter((milestone): milestone is MilestoneMarkerSource & { date: string } => milestone.date !== null)
		.filter(include)
		.map((milestone) => ({
			id: milestone.id,
			label: milestone.listName,
			date: milestone.date,
		}))
		.sort((a, b) => a.date.localeCompare(b.date, 'en'));
}

/** All dated milestones (including hidden anchors like a finished prior release). */
function buildDatedMilestoneMarkers(milestones: ReadonlyArray<MilestoneMarkerSource>): BurndownMilestoneMarker[] {
	return toSortedDatedMarkers(milestones, () => true);
}

export function buildBurndownMilestoneMarkers(
	milestones: ReadonlyArray<MilestoneMarkerSource>,
): BurndownMilestoneMarker[] {
	return toSortedDatedMarkers(milestones, (milestone) => milestone.hidden !== true && milestone.burndown !== false);
}

/**
 * X-axis window per chart milestone: day after previous dated milestone → this deadline.
 * Previous includes hidden dated anchors (e.g. finished 1.6.0). Without a previous date,
 * fallbackStartDate is used as-is.
 */
export function buildMilestoneBurndownWindows(
	chartMarkers: ReadonlyArray<BurndownMilestoneMarker>,
	boundaryMarkers: ReadonlyArray<BurndownMilestoneMarker>,
	fallbackStartDate: string,
): MilestoneBurndownWindow[] {
	const boundariesNewestFirst = [...boundaryMarkers].sort((a, b) => b.date.localeCompare(a.date, 'en'));
	return chartMarkers.map((marker) => {
		const previous = boundariesNewestFirst.find((boundary) => boundary.date < marker.date);
		const rawStart = previous ? addUtcDays(previous.date, 1) : fallbackStartDate;
		const startDate = rawStart < marker.date ? rawStart : addUtcDays(marker.date, -1);
		return {
			id: marker.id,
			startDate,
			endDate: marker.date,
		};
	});
}

/** Supports fractional days so the capacity line can hit exactly 0. */
function addUtcDays(isoDate: string, days: number): string {
	const ms = Date.parse(`${isoDate}T00:00:00Z`) + days * 24 * 60 * 60 * 1000;
	return new Date(ms).toISOString().slice(0, 10);
}

export function capacityRemainingAtDate(input: {
	startDate: string;
	startRemaining: number;
	hoursPerWeek: number;
	date: string;
}): number {
	const elapsedMs = Date.parse(`${input.date}T00:00:00Z`) - Date.parse(`${input.startDate}T00:00:00Z`);
	const weeksElapsed = elapsedMs / (7 * 24 * 60 * 60 * 1000);
	return Math.max(0, Math.round((input.startRemaining - weeksElapsed * input.hoursPerWeek) * 100) / 100);
}

/** Calendar weeks from startDate to endDate (can be negative if end is before start). */
export function calendarWeeksBetween(startDate: string, endDate: string): number {
	const elapsedMs = Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`);
	return Math.round((elapsedMs / (7 * 24 * 60 * 60 * 1000)) * 10) / 10;
}

/** Inclusive physical calendar days from startDate through endDate. */
export function calendarDaysInclusive(startDate: string, endDate: string): number {
	const elapsedMs = Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`);
	return Math.round(elapsedMs / (24 * 60 * 60 * 1000)) + 1;
}

/**
 * Linear remaining burn at hoursPerWeek: exactly two endpoints so the chart never kinks.
 * Ends at zero (may be after endDate when capacity is too low for the deadline).
 */
export function buildScopedCapacityBurndownPoints(input: {
	startDate: string;
	endDate: string;
	startRemaining: number;
	hoursPerWeek: number;
	today: string;
	extraDates?: ReadonlyArray<string>;
}): CapacityBurndownPoint[] {
	if (!(input.hoursPerWeek > 0) || input.startRemaining < 0) {
		return [];
	}

	if (input.startRemaining === 0) {
		return [{ date: input.startDate, capacityRemaining: 0 }];
	}

	const daysToZero = (input.startRemaining / input.hoursPerWeek) * 7;
	const zeroDate = addUtcDays(input.startDate, daysToZero);
	return [
		{ date: input.startDate, capacityRemaining: input.startRemaining },
		{ date: zeroDate, capacityRemaining: 0 },
	];
}

/** Desired burn: straight dashed guide from start remaining to 0 at the milestone end date. */
export function buildDesiredBurndownPoints(input: {
	startDate: string;
	endDate: string;
	startRemaining: number;
}): DesiredBurndownPoint[] {
	if (input.startRemaining < 0) {
		return [];
	}
	if (input.startRemaining === 0) {
		return [
			{ date: input.startDate, desiredRemaining: 0 },
			{ date: input.endDate, desiredRemaining: 0 },
		];
	}
	if (input.endDate < input.startDate) {
		return [{ date: input.startDate, desiredRemaining: input.startRemaining }];
	}
	return [
		{ date: input.startDate, desiredRemaining: input.startRemaining },
		{ date: input.endDate, desiredRemaining: 0 },
	];
}

/** Burn total remaining at hoursPerWeek; extends past target when capacity is too low to finish in time. */
export function buildCapacityBurndownPoints(input: {
	history: HistoryFile;
	targetDate: string | null;
	today: string;
	hoursPerWeek: number;
	milestoneDates?: ReadonlyArray<string>;
}): CapacityBurndownPoint[] {
	const snapshots = input.history.snapshots;
	if (snapshots.length === 0 || input.targetDate === null || !(input.hoursPerWeek > 0)) {
		return [];
	}

	const first = snapshots[0];
	if (!first) {
		return [];
	}

	return buildScopedCapacityBurndownPoints({
		startDate: first.date,
		endDate: input.targetDate,
		startRemaining: first.remainingHours,
		hoursPerWeek: input.hoursPerWeek,
		today: input.today,
		extraDates: [...snapshots.map((snapshot) => snapshot.date), ...(input.milestoneDates ?? [])],
	});
}

function escapeHtml(value: string): string {
	return value
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&#39;');
}

const BURNDOWN_END_MILESTONE_ID = 'release';

function fillMilestoneSeries(input: {
	windows: ReadonlyArray<MilestoneBurndownWindow>;
	history: HistoryFile;
	hoursPerWeek: number;
	today: string;
}): {
	milestoneCapacityPoints: Record<string, CapacityBurndownPoint[]>;
	milestoneDesiredPoints: Record<string, DesiredBurndownPoint[]>;
} {
	const milestoneCapacityPoints: Record<string, CapacityBurndownPoint[]> = {};
	const milestoneDesiredPoints: Record<string, DesiredBurndownPoint[]> = {};
	for (const window of input.windows) {
		const firstWithMilestone = input.history.snapshots.find(
			(snapshot) => snapshot.byMilestone[window.id] !== undefined,
		);
		const startRemaining = firstWithMilestone?.byMilestone[window.id]?.remainingHours;
		if (!firstWithMilestone || startRemaining === undefined || firstWithMilestone.date > window.endDate) {
			milestoneCapacityPoints[window.id] = [];
			milestoneDesiredPoints[window.id] = [];
			continue;
		}
		milestoneCapacityPoints[window.id] = buildScopedCapacityBurndownPoints({
			startDate: window.startDate,
			endDate: window.endDate,
			startRemaining,
			hoursPerWeek: input.hoursPerWeek,
			today: input.today,
			extraDates: input.history.snapshots.map((snapshot) => snapshot.date),
		});
		milestoneDesiredPoints[window.id] = buildDesiredBurndownPoints({
			startDate: window.startDate,
			endDate: window.endDate,
			startRemaining,
		});
	}
	return { milestoneCapacityPoints, milestoneDesiredPoints };
}

/** Chart payload for the dashboard (windows, capacity, desired). */
export function buildDashboardChartPayload(input: {
	planning: PlanningFile;
	history: HistoryFile;
	today: string;
	hoursPerWeek: number;
	chartBuckets: ReadonlyArray<ChartBucket>;
}) {
	const targetDate = findBurndownEndDate(input.planning.milestones, BURNDOWN_END_MILESTONE_ID);
	const milestoneMarkers = buildDatedMilestoneMarkers(input.planning.milestones);
	const burndownMilestoneMarkers = buildBurndownMilestoneMarkers(input.planning.milestones);
	const milestoneDates = milestoneMarkers.map((marker) => marker.date);
	const windowFallbackStart = input.history.snapshots[0]?.date ?? input.today;
	const milestoneBurndownWindows = buildMilestoneBurndownWindows(
		burndownMilestoneMarkers,
		milestoneMarkers,
		windowFallbackStart,
	);
	const capacityPoints = buildCapacityBurndownPoints({
		history: input.history,
		targetDate,
		today: input.today,
		hoursPerWeek: input.hoursPerWeek,
		milestoneDates,
	});
	const firstSnapshot = input.history.snapshots[0];
	const desiredPoints =
		firstSnapshot && targetDate
			? buildDesiredBurndownPoints({
					startDate: firstSnapshot.date,
					endDate: targetDate,
					startRemaining: firstSnapshot.remainingHours,
				})
			: [];
	const { milestoneCapacityPoints, milestoneDesiredPoints } = fillMilestoneSeries({
		windows: milestoneBurndownWindows,
		history: input.history,
		hoursPerWeek: input.hoursPerWeek,
		today: input.today,
	});
	return {
		planning: input.planning,
		history: input.history,
		capacityPoints,
		desiredPoints,
		milestoneCapacityPoints,
		milestoneDesiredPoints,
		milestoneMarkers,
		milestoneBurndownWindows,
		today: input.today,
		targetDate,
		hoursPerWeek: input.hoursPerWeek,
		chartBuckets: input.chartBuckets,
		weeksNeeded: Math.round((input.planning.totals.remainingHours / input.hoursPerWeek) * 10) / 10,
		calendarWeeksLeft: targetDate === null ? null : calendarWeeksBetween(input.today, targetDate),
	};
}

function buildMilestonesTableBodyHtml(input: {
	planning: PlanningFile;
	trackedLists: ReadonlyArray<PlanningTrackedList>;
	today: string;
}): string {
	const visibleMilestones = input.planning.milestones.filter((milestone) => !milestone.hidden);
	const milestoneRows = visibleMilestones
		.map((milestone) => {
			const overdue = milestone.date !== null && milestone.date < input.today && milestone.remainingHours > 0;
			return `<tr class="${overdue ? 'overdue' : ''}">
  <td>${escapeHtml(milestone.id)}</td>
  <td>${escapeHtml(milestone.listName)}</td>
  <td>${milestone.date ? escapeHtml(formatDbDateYear(milestone.date)) : '—'}</td>
  <td>${milestone.remainingHours}</td>
  <td>${milestone.doneHours}</td>
  <td>${milestone.totalHours}</td>
  <td>${milestone.taskCount}</td>
  <td>${milestone.missingHoursCount}</td>
</tr>`;
		})
		.join('\n');
	const trackedRows = input.trackedLists
		.map(
			(list) => `<tr class="tracked" title="Niet meegenomen in totalen of burndown">
  <td>—</td>
  <td>${escapeHtml(list.listName)}</td>
  <td>—</td>
  <td>${list.remainingHours}</td>
  <td>${list.doneHours}</td>
  <td>${list.totalHours}</td>
  <td>${list.taskCount}</td>
  <td>${list.missingHoursCount}</td>
</tr>`,
		)
		.join('\n');
	const totals = visibleMilestones.reduce(
		(sum, row) => {
			sum.remainingHours += row.remainingHours;
			sum.doneHours += row.doneHours;
			sum.totalHours += row.totalHours;
			sum.taskCount += row.taskCount;
			sum.missingHoursCount += row.missingHoursCount;
			return sum;
		},
		{ remainingHours: 0, doneHours: 0, totalHours: 0, taskCount: 0, missingHoursCount: 0 },
	);
	const totalsRow = `<tr class="totals">
  <td colspan="3">Totaal</td>
  <td>${totals.remainingHours}</td>
  <td>${totals.doneHours}</td>
  <td>${totals.totalHours}</td>
  <td>${totals.taskCount}</td>
  <td>${totals.missingHoursCount}</td>
</tr>`;
	return `${milestoneRows}\n${trackedRows}\n${totalsRow}`;
}

function buildMilestoneBurndownGridHtml(input: {
	planning: PlanningFile;
	milestoneBurndownWindows: ReadonlyArray<MilestoneBurndownWindow>;
}): string {
	const windowsByMilestoneId = new Map(input.milestoneBurndownWindows.map((window) => [window.id, window]));
	return input.planning.milestones
		.filter((milestone) => !milestone.hidden && milestone.burndown)
		.map((milestone) => {
			const window = windowsByMilestoneId.get(milestone.id);
			const dayCount = window === undefined ? null : calendarDaysInclusive(window.startDate, window.endDate);
			const title = dayCount === null ? milestone.id : `${milestone.id} (${dayCount} dagen)`;
			const subtitleParts = [
				milestone.listName.toLowerCase() !== milestone.id.toLowerCase() ? milestone.listName : null,
				milestone.date ? formatDbDateLongYear(milestone.date) : null,
				`rest ${milestone.remainingHours}u`,
			].filter((part): part is string => part !== null && part !== '');
			return `          <section class="panel">
            <h2>${escapeHtml(title)}</h2>
            <p class="meta" style="margin-top: -4px; margin-bottom: 8px">${escapeHtml(subtitleParts.join(' · '))}</p>
            <canvas id="milestoneBurndown-${escapeHtml(milestone.id)}"></canvas>
          </section>`;
		})
		.join('\n');
}

type DashboardDayView = {
	date: string;
	generatedLabel: string;
	source: string;
	remainingHours: number;
	calendarWeeksLeftLabel: string;
	hoursPerWeek: number;
	weeksNeeded: number;
	/** Pre-rendered with current layout from archive numbers (not stored in archives.json). */
	milestonesBodyHtml: string;
	milestoneBurndownHtml: string;
	chart: ReturnType<typeof buildDashboardChartPayload>;
};

/** One dashboard view per archived day; history truncated through that day. */
export function buildDashboardDayViews(input: {
	archive: DashboardArchiveFile;
	history: HistoryFile;
}): DashboardDayView[] {
	return input.archive.days.map((day) => buildDashboardDayView(day, input.history));
}

function buildDashboardDayView(day: DashboardArchiveDay, history: HistoryFile): DashboardDayView {
	const planning = planningFromDashboardArchiveDay(day);
	const dayHistory = historyThroughDate(history, day.date);
	const chartBuckets = buildChartBuckets({ milestones: planning.milestones });
	const chart = buildDashboardChartPayload({
		planning,
		history: dayHistory,
		today: day.date,
		hoursPerWeek: day.hoursPerWeek,
		chartBuckets,
	});
	return {
		date: day.date,
		generatedLabel: formatDateTimeLongYear(new Date(day.generatedAt)),
		source: day.source,
		remainingHours: day.totals.remainingHours,
		calendarWeeksLeftLabel: chart.calendarWeeksLeft === null ? '—' : `${chart.calendarWeeksLeft}w`,
		hoursPerWeek: day.hoursPerWeek,
		weeksNeeded: chart.weeksNeeded,
		milestonesBodyHtml: buildMilestonesTableBodyHtml({
			planning,
			trackedLists: planning.trackedLists,
			today: day.date,
		}),
		milestoneBurndownHtml: buildMilestoneBurndownGridHtml({
			planning,
			milestoneBurndownWindows: chart.milestoneBurndownWindows,
		}),
		chart,
	};
}

export function renderDashboardHtml(input: {
	archive: DashboardArchiveFile;
	history: HistoryFile;
	selectedDate: string;
}): string {
	const days = buildDashboardDayViews(input);
	const selected = days.find((day) => day.date === input.selectedDate) ?? days[days.length - 1] ?? null;
	if (selected === null) {
		throw new Error('Dashboard archive has no days to render');
	}

	const dayOptions = days
		.map((day) => {
			const selectedAttr = day.date === selected.date ? ' selected' : '';
			return `<option value="${escapeHtml(day.date)}"${selectedAttr}>${escapeHtml(day.generatedLabel)}</option>`;
		})
		.join('\n');

	const daysJson = JSON.stringify(days).replaceAll('<', '\\u003c');

	return `<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Planning Mplifi Livegang</title>
  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.8/dist/chart.umd.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/chartjs-plugin-annotation@3.1.0/dist/chartjs-plugin-annotation.min.js"></script>
  <style>
    :root {
      color-scheme: light dark;
      --bg: #0f1419;
      --panel: #1a2332;
      --text: #e7ecf3;
      --muted: #9aa8bc;
      --accent: #3b82f6;
      --danger: #ef4444;
      --border: #2a3648;
    }
    @media (prefers-color-scheme: light) {
      :root {
        --bg: #f4f7fb;
        --panel: #ffffff;
        --text: #0f172a;
        --muted: #64748b;
        --border: #dbe3ef;
      }
    }
    body {
      margin: 0;
      font-family: "Segoe UI", system-ui, sans-serif;
      background: var(--bg);
      color: var(--text);
    }
    main { max-width: 1100px; margin: 0 auto; padding: 24px; }
    h1 { margin: 0 0 8px; font-size: 1.6rem; }
    .meta { color: var(--muted); margin-bottom: 24px; }
    .meta-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: baseline; margin-bottom: 24px; color: var(--muted); }
    .generated-btn {
      appearance: none;
      border: none;
      background: transparent;
      color: var(--accent);
      font: inherit;
      padding: 0;
      text-decoration: underline;
      text-underline-offset: 3px;
      cursor: pointer;
    }
    .generated-btn:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 3px;
      border-radius: 4px;
    }
    dialog {
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 20px;
      background: var(--panel);
      color: var(--text);
      max-width: min(420px, calc(100vw - 32px));
    }
    dialog::backdrop { background: rgb(0 0 0 / 0.45); }
    dialog h2 { margin: 0 0 12px; font-size: 1.1rem; }
    dialog .actions { display: flex; gap: 8px; justify-content: flex-end; margin-top: 16px; }
    dialog select {
      width: 100%;
      margin-top: 8px;
      padding: 8px 10px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--bg);
      color: var(--text);
      font: inherit;
    }
    dialog button {
      font: inherit;
      padding: 8px 12px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--bg);
      color: var(--text);
      cursor: pointer;
    }
    dialog button.primary {
      background: var(--accent);
      border-color: var(--accent);
      color: #fff;
    }
    .grid { display: grid; gap: 16px; grid-template-columns: 1fr; }
    @media (min-width: 900px) {
      .grid.charts { grid-template-columns: 1fr 1fr; }
    }
    .panel {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 16px;
    }
    .panel h2 { margin: 0 0 12px; font-size: 1rem; }
    canvas { width: 100%; max-height: 320px; }
    table { width: 100%; border-collapse: collapse; font-size: 0.92rem; }
    th, td { text-align: left; padding: 8px; border-bottom: 1px solid var(--border); }
    th { color: var(--muted); font-weight: 600; }
    tr.overdue td { color: var(--danger); }
    tr.tracked td { color: var(--muted); }
    tr.totals td {
      font-weight: 700;
      border-top: 2px solid var(--text);
      border-bottom: none;
      padding-top: 12px;
    }
    .stats {
      display: grid;
      gap: 12px;
      margin-bottom: 16px;
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    @media (min-width: 800px) {
      .stats { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    }
    .stat {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 12px 14px;
    }
    .stat .label { color: var(--muted); font-size: 0.8rem; }
    .stat .value { font-size: 1.3rem; font-weight: 700; }
    @page { size: A4; margin: 12mm; }
    @media print {
      :root {
        color-scheme: light;
        --bg: #ffffff;
        --panel: #ffffff;
        --text: #0f172a;
        --muted: #475569;
        --border: #cbd5e1;
      }
      * {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      body {
        background: #ffffff;
        color: #0f172a;
        font-size: 11px;
      }
      main { max-width: none; margin: 0; padding: 0; }
      h1 { font-size: 1.35rem; margin-bottom: 4px; }
      h1, h2 { break-after: avoid; page-break-after: avoid; }
      .meta, .meta-row { margin-bottom: 12px; font-size: 0.85rem; }
      .generated-btn { color: inherit; text-decoration: none; }
      dialog,
      dialog[open] {
        display: none;
      }
      .stats {
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 8px;
        margin-bottom: 12px;
      }
      .stat { padding: 8px 10px; border-radius: 6px; }
      .stat .value { font-size: 1.1rem; }
      .grid.charts { grid-template-columns: 1fr 1fr; gap: 10px; }
      .panel { padding: 10px 12px; border-radius: 8px; }
      .panel.section-group {
        border: none;
        padding: 0;
        background: transparent;
        break-inside: auto;
        page-break-inside: auto;
      }
      .stat,
      .panel:not(.section-group),
      tr {
        break-inside: avoid;
        page-break-inside: avoid;
      }
      thead { display: table-header-group; }
      table { font-size: 0.85rem; }
      th, td { padding: 5px 6px; }
      canvas {
        display: block;
        margin: 0 auto;
        max-width: 100%;
        max-height: 210px;
      }
      #lineChart { max-height: 240px; }
    }
  </style>
</head>
<body>
  <main>
    <h1>Planning Mplifi Livegang</h1>
    <p class="meta-row">
      <span>Gegenereerd:</span>
      <button type="button" class="generated-btn" id="openDayPicker" aria-haspopup="dialog" aria-controls="dayPickerDialog">${escapeHtml(selected.generatedLabel)}</button>
      <span>· Bron: <span id="sourceLabel">${escapeHtml(selected.source)}</span></span>
    </p>
    <dialog id="dayPickerDialog" aria-labelledby="dayPickerTitle" closedby="any">
      <h2 id="dayPickerTitle">Dashboard van dag</h2>
      <p class="meta" style="margin: 0">Kies een eerdere generate (één snapshot per dag).</p>
      <form method="dialog" id="dayPickerForm">
        <label for="daySelect">Datum</label>
        <select id="daySelect" name="day" autofocus>
${dayOptions}
        </select>
        <div class="actions">
          <button type="button" id="cancelDayBtn">Annuleren</button>
          <button type="submit" class="primary" value="apply">Tonen</button>
        </div>
      </form>
    </dialog>
    <div class="stats">
      <div class="stat"><div class="label">Resterend</div><div class="value" id="statRemaining">${selected.remainingHours}u</div></div>
      <div class="stat"><div class="label">Weken tot eindpunt</div><div class="value" id="statWeeksLeft">${escapeHtml(selected.calendarWeeksLeftLabel)}</div></div>
      <div class="stat"><div class="label">Werkuren / week</div><div class="value" id="statHoursPerWeek">${selected.hoursPerWeek}u</div></div>
      <div class="stat"><div class="label">Benodigde werkweken</div><div class="value" id="statWeeksNeeded">${selected.weeksNeeded}w</div></div>
    </div>
    <section class="panel" style="margin-bottom: 16px">
      <h2>Milestones</h2>
      <table>
        <thead>
          <tr>
            <th>Id</th><th>Label</th><th>Datum</th><th>Rest</th><th>Klaar</th><th>Totaal</th><th>Taken</th><th>Niet ingeschatte taken</th>
          </tr>
        </thead>
        <tbody id="milestonesBody">
${selected.milestonesBodyHtml}
        </tbody>
      </table>
    </section>
    <div class="grid charts">
      <section class="panel" style="grid-column: 1 / -1">
        <h2>Burndown</h2>
        <canvas id="lineChart"></canvas>
      </section>
      <section class="panel"><h2>Resterende uren</h2><canvas id="pieChart"></canvas></section>
      <section class="panel"><h2>Resterend vs klaar</h2><canvas id="barChart"></canvas></section>
      <section class="panel section-group" style="grid-column: 1 / -1">
        <h2>Burndown per milestone</h2>
        <div class="grid charts" id="milestoneBurndownGrid">
${selected.milestoneBurndownHtml}
        </div>
      </section>
    </div>
  </main>
  <script>
    const DAYS = ${daysJson};
    const bucketColors = ['#3b82f6','#22c55e','#f59e0b','#ef4444','#a855f7','#14b8a6','#64748b','#0ea5e9','#e11d48'];
    let charts = [];
    let currentDate = ${JSON.stringify(selected.date)};
    function toMs(iso) {
      return Date.parse(iso + 'T00:00:00Z');
    }
    function toIso(ms) {
      return new Date(ms).toISOString().slice(0, 10);
    }
    function formatAxisDate(iso) {
      const match = /^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(iso);
      return match ? match[3] + '-' + match[2] + '-' + match[1] : iso;
    }
    function seriesFromMap(map) {
      return [...map.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([date, value]) => ({ x: toMs(date), y: value }));
    }
    function capacitySeriesFromPoints(points) {
      return (points || [])
        .map((point) => ({ x: toMs(point.date), y: point.capacityRemaining }))
        .sort((a, b) => a.x - b.x);
    }
    function desiredSeriesFromPoints(points) {
      return (points || [])
        .map((point) => ({ x: toMs(point.date), y: point.desiredRemaining }))
        .sort((a, b) => a.x - b.x);
    }
    const DAY_MS = 24 * 60 * 60 * 1000;
    function buildDateTicks(minMs, maxMs, maxTicks) {
      if (!Number.isFinite(minMs) || !Number.isFinite(maxMs) || maxMs < minMs) return [];
      const totalDays = Math.round((maxMs - minMs) / DAY_MS);
      const stepDays = Math.max(1, Math.ceil(totalDays / Math.max(1, maxTicks - 1)));
      const ticks = [];
      for (let t = maxMs; t >= minMs; t -= stepDays * DAY_MS) {
        ticks.push({ value: t });
      }
      return ticks.reverse();
    }
    function destroyCharts() {
      for (const chart of charts) {
        chart.destroy();
      }
      charts = [];
    }
    function mountCharts(DATA) {
      const buckets = DATA.chartBuckets;
      const pieLabels = buckets.map((b) => b.label);
      const pieValues = buckets.map((b) => b.remainingHours);
      const barMilestones = DATA.planning.milestones.filter((m) => !m.hidden);
      charts.push(new Chart(document.getElementById('pieChart'), {
        type: 'pie',
        data: {
          labels: pieLabels,
          datasets: [{ data: pieValues, backgroundColor: pieLabels.map((_, i) => bucketColors[i % bucketColors.length]) }]
        },
        options: { plugins: { legend: { position: 'bottom' } } }
      }));
      charts.push(new Chart(document.getElementById('barChart'), {
        type: 'bar',
        data: {
          labels: barMilestones.map((m) => m.id),
          datasets: [
            { label: 'Resterend', data: barMilestones.map((m) => m.remainingHours), backgroundColor: '#3b82f6' },
            { label: 'Klaar', data: barMilestones.map((m) => m.doneHours), backgroundColor: '#22c55e' }
          ]
        },
        options: {
          responsive: true,
          scales: { x: { stacked: false }, y: { beginAtZero: true } }
        }
      }));
      const capacityByDate = new Map(DATA.capacityPoints.map((p) => [p.date, p.capacityRemaining]));
      const desiredByDate = new Map((DATA.desiredPoints || []).map((p) => [p.date, p.desiredRemaining]));
      const markerByDate = new Map(DATA.milestoneMarkers.map((m) => [m.date, m]));
      const remainingSeries = DATA.history.snapshots
        .map((s) => ({ x: toMs(s.date), y: s.remainingHours }))
        .sort((a, b) => a.x - b.x);
      const capacitySeries = seriesFromMap(capacityByDate);
      const desiredSeries = seriesFromMap(desiredByDate);
      const milestoneAnnotations = Object.fromEntries(
        DATA.milestoneMarkers.map((marker, index) => {
          const isRelease = marker.id === 'release';
          return [
            'milestone-' + index,
            {
              type: 'line',
              xMin: toMs(marker.date),
              xMax: toMs(marker.date),
              borderColor: isRelease ? '#ef4444' : '#94a3b8',
              borderWidth: isRelease ? 2 : 1,
              borderDash: isRelease ? [] : [4, 4],
              label: {
                display: true,
                content: marker.id,
                position: 'start',
                backgroundColor: isRelease ? '#ef4444' : '#64748b',
                color: '#ffffff',
                font: { size: 11, weight: '600' },
                padding: 4,
              },
            },
          ];
        }),
      );
      const projectStartCandidates = [
        ...remainingSeries.map((p) => p.x),
        ...capacitySeries.map((p) => p.x),
        ...desiredSeries.map((p) => p.x),
        ...DATA.milestoneMarkers.map((m) => toMs(m.date)),
      ];
      const projectMinMs = projectStartCandidates.length > 0 ? Math.min(...projectStartCandidates) : undefined;
      const projectMaxMs = DATA.targetDate ? toMs(DATA.targetDate) : undefined;
      charts.push(new Chart(document.getElementById('lineChart'), {
        type: 'line',
        data: {
          datasets: [
            {
              label: 'Resterend (' + DATA.hoursPerWeek + 'u/w)',
              data: capacitySeries,
              borderColor: '#3b82f6',
              borderWidth: 2,
              spanGaps: true,
              tension: 0,
              pointRadius: 0,
            },
            {
              label: 'Gewenst',
              data: desiredSeries,
              borderColor: '#94a3b8',
              borderDash: [6, 4],
              borderWidth: 2,
              spanGaps: true,
              tension: 0,
              pointRadius: 0,
            },
            {
              label: 'Werkelijk',
              data: remainingSeries,
              borderColor: '#facc15',
              backgroundColor: '#fde047',
              borderWidth: 2,
              spanGaps: true,
              tension: 0,
              pointRadius: 5,
              pointHoverRadius: 6,
              showLine: false,
            },
          ]
        },
        options: {
          responsive: true,
          parsing: false,
          layout: { padding: { top: 28 } },
          scales: {
            x: {
              type: 'linear',
              min: projectMinMs,
              max: projectMaxMs,
              afterBuildTicks: (axis) => {
                if (projectMinMs === undefined || projectMaxMs === undefined) return;
                axis.ticks = buildDateTicks(projectMinMs, projectMaxMs, 14);
              },
              ticks: {
                maxRotation: 70,
                minRotation: 45,
                autoSkip: projectMaxMs === undefined,
                maxTicksLimit: 14,
                callback: (value) => formatAxisDate(toIso(value))
              }
            },
            y: { beginAtZero: true, title: { display: true, text: 'Uren resterend' } }
          },
          plugins: {
            annotation: {
              annotations: milestoneAnnotations,
            },
            tooltip: {
              callbacks: {
                title: (items) => {
                  const iso = toIso(items[0]?.parsed?.x);
                  const marker = markerByDate.get(iso);
                  return marker ? iso + ' · ' + marker.id : iso;
                }
              }
            }
          }
        },
      }));
      const windowsById = new Map((DATA.milestoneBurndownWindows || []).map((window) => [window.id, window]));
      DATA.planning.milestones.filter((milestone) => !milestone.hidden && milestone.burndown).forEach((milestone) => {
        const canvas = document.getElementById('milestoneBurndown-' + milestone.id);
        if (!canvas) return;
        const window = windowsById.get(milestone.id);
        const windowStartMs = window ? toMs(window.startDate) : null;
        const endMs = window ? toMs(window.endDate) : (milestone.date ? toMs(milestone.date) : null);
        const series = DATA.history.snapshots
          .map((snapshot) => {
            const entry = snapshot.byMilestone[milestone.id];
            if (!entry) return null;
            const x = toMs(snapshot.date);
            if (windowStartMs !== null && x < windowStartMs) return null;
            if (endMs !== null && x > endMs) return null;
            return { x, y: entry.remainingHours };
          })
          .filter((point) => point !== null)
          .sort((a, b) => a.x - b.x);
        const capacitySeriesForMilestone = capacitySeriesFromPoints(
          DATA.milestoneCapacityPoints?.[milestone.id],
        );
        const desiredSeriesForMilestone = desiredSeriesFromPoints(
          DATA.milestoneDesiredPoints?.[milestone.id],
        );
        const capacityEndMs = capacitySeriesForMilestone.length > 0
          ? capacitySeriesForMilestone[capacitySeriesForMilestone.length - 1].x
          : null;
        const startMs = windowStartMs;
        const maxMs = endMs === null
          ? capacityEndMs
          : (capacityEndMs === null ? endMs : Math.max(endMs, capacityEndMs));
        charts.push(new Chart(canvas, {
          type: 'line',
          data: {
            datasets: [
              {
                label: 'Resterend (' + DATA.hoursPerWeek + 'u/w)',
                data: capacitySeriesForMilestone,
                borderColor: '#3b82f6',
                borderWidth: 2,
                spanGaps: true,
                tension: 0,
                pointRadius: 0,
              },
              {
                label: 'Gewenst',
                data: desiredSeriesForMilestone,
                borderColor: '#94a3b8',
                borderDash: [6, 4],
                borderWidth: 2,
                spanGaps: true,
                tension: 0,
                pointRadius: 0,
              },
              {
                label: 'Werkelijk',
                data: series,
                borderColor: '#facc15',
                backgroundColor: '#fde047',
                borderWidth: 2,
                spanGaps: true,
                tension: 0,
                pointRadius: 5,
                pointHoverRadius: 6,
                showLine: false,
              },
            ],
          },
          options: {
            responsive: true,
            parsing: false,
            layout: { padding: { top: 8 } },
            scales: {
              x: {
                type: 'linear',
                min: startMs ?? undefined,
                max: maxMs ?? undefined,
                ticks: {
                  maxRotation: 70,
                  minRotation: 45,
                  autoSkip: true,
                  maxTicksLimit: 8,
                  callback: (value) => formatAxisDate(toIso(value))
                }
              },
              y: { beginAtZero: true, grace: '5%', title: { display: true, text: 'Uren resterend' } }
            },
            plugins: {
              legend: { display: series.length > 0 },
            }
          },
        }));
      });
    }
    function applyDay(date) {
      const day = DAYS.find((entry) => entry.date === date) || DAYS[DAYS.length - 1];
      if (!day) return;
      currentDate = day.date;
      document.getElementById('openDayPicker').textContent = day.generatedLabel;
      document.getElementById('sourceLabel').textContent = day.source;
      document.getElementById('statRemaining').textContent = day.remainingHours + 'u';
      document.getElementById('statWeeksLeft').textContent = day.calendarWeeksLeftLabel;
      document.getElementById('statHoursPerWeek').textContent = day.hoursPerWeek + 'u';
      document.getElementById('statWeeksNeeded').textContent = day.weeksNeeded + 'w';
      document.getElementById('milestonesBody').innerHTML = day.milestonesBodyHtml;
      document.getElementById('milestoneBurndownGrid').innerHTML = day.milestoneBurndownHtml;
      document.getElementById('daySelect').value = day.date;
      destroyCharts();
      mountCharts(day.chart);
      history.replaceState(null, '', '#' + day.date);
    }
    const dayPickerDialog = document.getElementById('dayPickerDialog');
    document.getElementById('openDayPicker').addEventListener('click', () => {
      document.getElementById('daySelect').value = currentDate;
      dayPickerDialog.showModal();
    });
    document.getElementById('cancelDayBtn').addEventListener('click', () => {
      dayPickerDialog.close('cancel');
    });
    dayPickerDialog.addEventListener('close', () => {
      if (dayPickerDialog.returnValue !== 'apply') {
        dayPickerDialog.returnValue = '';
        return;
      }
      applyDay(document.getElementById('daySelect').value);
      dayPickerDialog.returnValue = '';
    });
    function resizeChartsForPrint() {
      for (const chart of charts) {
        chart.resize();
      }
    }
    window.addEventListener('beforeprint', resizeChartsForPrint);
    window.addEventListener('afterprint', resizeChartsForPrint);
    const hashDate = location.hash.replace(/^#/, '');
    const initial = DAYS.find((day) => day.date === hashDate)?.date || currentDate;
    applyDay(initial);
  </script>
</body>
</html>
`;
}
