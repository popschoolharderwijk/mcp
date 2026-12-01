import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { renderDashboardHtml } from './dashboardHelpers';
import {
	buildPlanningFile,
	parseDashboardArchiveFile,
	parseHistoryFile,
	parseSettingsFile,
	toDashboardArchiveDay,
	upsertDashboardArchiveDay,
	upsertHistorySnapshot,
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
	planningPath: string;
	historyPath: string;
	archivePath: string;
	dashboardPath: string;
	archiveDayCount: number;
	milestoneCount: number;
	remainingHours: number;
	hoursPerWeek: number;
	doneHours: number;
	taskCount: number;
	warnings: ReadonlyArray<string>;
}): void {
	const remainingWeeks = Math.round((input.remainingHours / input.hoursPerWeek) * 10) / 10;
	console.log(`Wrote ${path.relative(process.cwd(), input.planningPath)}`);
	console.log(`Wrote ${path.relative(process.cwd(), input.historyPath)}`);
	console.log(`Wrote ${path.relative(process.cwd(), input.archivePath)} (${input.archiveDayCount} day(s))`);
	console.log(`Wrote ${path.relative(process.cwd(), input.dashboardPath)}`);
	console.log(
		`Milestones: ${input.milestoneCount} · remaining ${input.remainingHours}u (${remainingWeeks}w @ ${input.hoursPerWeek}u/w) · done ${input.doneHours}u · tasks ${input.taskCount}`,
	);
	for (const warning of input.warnings) {
		console.warn(`Warning: ${warning}`);
	}
}

async function main(): Promise<void> {
	const inputPath = path.resolve(ROOT, readArg('--input') ?? 'trello.json');
	const settingsPath = path.resolve(ROOT, readArg('--settings') ?? 'settings.json');
	const planningPath = path.resolve(ROOT, 'planning.json');
	const historyPath = path.resolve(ROOT, 'history.json');
	const archivePath = path.resolve(ROOT, 'archives.json');
	const dashboardPath = path.resolve(ROOT, 'dashboard.html');

	await mkdir(ROOT, { recursive: true });

	const settings = parseSettingsFile(await readJson(settingsPath));
	const { tasks, warnings: parseWarnings } = parseTrelloBoard(await readJson(inputPath), {
		trackedLists: settings.trackedLists,
		milestoneIds: settings.milestones.map((milestone) => milestone.id),
		listMilestones: settings.listMilestones,
	});

	const generatedAt = new Date().toISOString();
	const snapshotDate = utcDateString(generatedAt);
	const { planning, warnings: mergeWarnings } = buildPlanningFile({
		tasks,
		milestoneDates: settings.milestones,
		trackedLists: settings.trackedLists,
		generatedAt,
		source: path.basename(inputPath),
	});

	const history = upsertHistorySnapshot(parseHistoryFile(await readJsonOrNull(historyPath)), planning, snapshotDate);
	const archive = upsertDashboardArchiveDay(
		parseDashboardArchiveFile(await readJsonOrNull(archivePath)),
		toDashboardArchiveDay({
			planning,
			hoursPerWeek: settings.hoursPerWeek,
			date: snapshotDate,
		}),
	);
	const html = renderDashboardHtml({
		archive,
		history,
		selectedDate: snapshotDate,
	});

	await Bun.write(planningPath, `${JSON.stringify(planning, null, '\t')}\n`);
	await Bun.write(historyPath, `${JSON.stringify(history, null, '\t')}\n`);
	await Bun.write(archivePath, `${JSON.stringify(archive, null, '\t')}\n`);
	await Bun.write(dashboardPath, html);

	logPlanningResult({
		planningPath,
		historyPath,
		archivePath,
		dashboardPath,
		archiveDayCount: archive.days.length,
		milestoneCount: planning.milestones.length,
		remainingHours: planning.totals.remainingHours,
		hoursPerWeek: settings.hoursPerWeek,
		doneHours: planning.totals.doneHours,
		taskCount: planning.tasks.length,
		warnings: [...parseWarnings, ...mergeWarnings],
	});
}

main().catch((error: unknown) => {
	const message = error instanceof Error ? error.message : String(error);
	console.error(message);
	process.exit(1);
});
