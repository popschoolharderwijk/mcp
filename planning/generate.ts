import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { renderDashboardHtml } from './dashboardHelpers';
import {
	buildPlanningFile,
	parseArchiveFile,
	parseSettingsFile,
	sumCapacityStats,
	toArchiveDay,
	upsertArchiveDay,
	utcDateString,
} from './mergeHelpers';
import { parseTrelloBoard } from './parseHelpers';

const ROOT = path.resolve(import.meta.dir);

function readArg(flag: string): string | null {
	const index = process.argv.indexOf(flag);
	if (index === -1) {
		return null;
	}
	return process.argv[index + 1] ?? null;
}

async function readJson(filePath: string): Promise<unknown> {
	const file = Bun.file(filePath);
	if (!(await file.exists())) {
		throw new Error(`Missing file: ${filePath}`);
	}
	return file.json();
}

async function readJsonOrNull(filePath: string): Promise<unknown> {
	const file = Bun.file(filePath);
	return (await file.exists()) ? file.json() : null;
}

function logPlanningResult(input: {
	archivePath: string;
	dashboardPath: string;
	archiveDayCount: number;
	milestoneCount: number;
	openHours: number;
	hoursPerWeek: number;
	doneHours: number;
	taskCount: number;
	warnings: ReadonlyArray<string>;
}): void {
	const remainingWeeks = Math.round((input.openHours / input.hoursPerWeek) * 10) / 10;
	console.log(`Wrote ${path.relative(process.cwd(), input.archivePath)} (${input.archiveDayCount} day(s))`);
	console.log(`Wrote ${path.relative(process.cwd(), input.dashboardPath)}`);
	console.log(
		`Milestones: ${input.milestoneCount} · open ${input.openHours}u (${remainingWeeks}w @ ${input.hoursPerWeek}u/w) · done ${input.doneHours}u · tasks ${input.taskCount}`,
	);
	for (const warning of input.warnings) {
		console.warn(`Warning: ${warning}`);
	}
}

async function main(): Promise<void> {
	const inputPath = path.resolve(ROOT, readArg('--input') ?? 'trello.json');
	const settingsPath = path.resolve(ROOT, readArg('--settings') ?? 'settings.json');
	const archivePath = path.resolve(ROOT, 'archive.json');
	const dashboardPath = path.resolve(ROOT, 'dashboard.html');

	await mkdir(ROOT, { recursive: true });

	const settings = parseSettingsFile(await readJson(settingsPath));
	const trackedLists =
		settings.backlogList === null ? [settings.bugsList] : [settings.backlogList, settings.bugsList];
	const { tasks, warnings: parseWarnings } = parseTrelloBoard(await readJson(inputPath), {
		trackedLists,
		milestoneIds: settings.milestones.map((milestone) => milestone.id),
		listMilestones: settings.listMilestones,
	});

	const generatedAt = new Date().toISOString();
	const snapshotDate = utcDateString(generatedAt);
	const { planning, warnings: mergeWarnings } = buildPlanningFile({
		tasks,
		milestoneDates: settings.milestones,
		backlogList: settings.backlogList,
		bugsList: settings.bugsList,
		generatedAt,
	});

	const archive = upsertArchiveDay(
		parseArchiveFile(await readJsonOrNull(archivePath)),
		toArchiveDay({
			planning,
			hoursPerWeek: settings.hoursPerWeek,
		}),
	);
	const html = renderDashboardHtml({
		archive,
		settingsMilestones: settings.milestones,
		burndownEndMilestoneId: settings.burndownEnd,
		selectedDate: snapshotDate,
	});

	await Bun.write(archivePath, `${JSON.stringify(archive, null, '\t')}\n`);
	await Bun.write(dashboardPath, html);

	const totals = sumCapacityStats({ milestones: planning.milestones, bugs: planning.bugs });
	logPlanningResult({
		archivePath,
		dashboardPath,
		archiveDayCount: archive.days.length,
		milestoneCount: planning.milestones.length,
		openHours: totals.hours.open,
		hoursPerWeek: settings.hoursPerWeek,
		doneHours: totals.hours.total - totals.hours.open,
		taskCount: planning.tasks.length,
		warnings: [...parseWarnings, ...mergeWarnings],
	});
}

main().catch((error: unknown) => {
	const message = error instanceof Error ? error.message : String(error);
	console.error(message);
	process.exit(1);
});
