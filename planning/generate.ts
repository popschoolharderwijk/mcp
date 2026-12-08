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

export type BoardSource = { kind: 'json'; path: string } | { kind: 'login' };

function readArg(flag: string): string | null {
	const index = process.argv.indexOf(flag);
	if (index === -1) {
		return null;
	}
	return process.argv[index + 1] ?? null;
}

function hasFlag(argv: ReadonlyArray<string>, flag: string): boolean {
	return argv.includes(flag);
}

/** Optional path after `flag`; next argv starting with `-` is another flag, not a path. */
function readOptionalPathArg(argv: ReadonlyArray<string>, flag: string): string | null {
	const index = argv.indexOf(flag);
	if (index === -1) {
		return null;
	}
	const next = argv[index + 1];
	if (next === undefined || next.startsWith('-')) {
		return null;
	}
	return next;
}

/**
 * Default source is Trello API login. `--json <path>` reads a board export.
 * Both flags together, or `--json` without a path, are errors.
 */
export function resolveBoardSource(argv: ReadonlyArray<string>, rootDir: string): BoardSource {
	if (hasFlag(argv, '--json')) {
		if (hasFlag(argv, '--login')) {
			throw new Error('Use either --login or --json <path>, not both');
		}
		const filePath = readOptionalPathArg(argv, '--json');
		if (filePath === null) {
			throw new Error('--json requires a path (e.g. --json trello.json)');
		}
		return { kind: 'json', path: path.resolve(rootDir, filePath) };
	}
	return { kind: 'login' };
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

function requireEnv(name: string): string {
	const value = process.env[name]?.trim();
	if (!value) {
		throw new Error(`--login requires ${name} in env (Bun preload: $SECRETS_PATH/.env or .env.local)`);
	}
	return value;
}

async function fetchTrelloBoard(): Promise<unknown> {
	const key = requireEnv('TRELLO_KEY');
	const token = requireEnv('TRELLO_TOKEN');
	const boardId = requireEnv('TRELLO_BOARD_ID');

	const url = new URL(`https://api.trello.com/1/boards/${encodeURIComponent(boardId)}`);
	url.searchParams.set('cards', 'all');
	url.searchParams.set('card_fields', 'id,idShort,name,idList,closed,labels');
	url.searchParams.set('lists', 'all');
	url.searchParams.set('list_fields', 'id,name,closed');
	url.searchParams.set('key', key);
	url.searchParams.set('token', token);

	const response = await fetch(url);
	if (!response.ok) {
		const body = (await response.text()).slice(0, 200);
		throw new Error(`Trello API ${response.status}: ${body}`);
	}
	return response.json();
}

async function loadBoardData(source: BoardSource): Promise<unknown> {
	if (source.kind === 'json') {
		return readJson(source.path);
	}
	return fetchTrelloBoard();
}

function logBoardSource(source: BoardSource): void {
	if (source.kind === 'login') {
		console.log(`Fetching Trello board ${process.env.TRELLO_BOARD_ID?.trim() ?? ''}…`);
		return;
	}
	console.log(`Reading ${path.relative(process.cwd(), source.path)}`);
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
	const source = resolveBoardSource(process.argv, ROOT);
	const settingsPath = path.resolve(ROOT, readArg('--settings') ?? 'settings.json');
	const archivePath = path.resolve(ROOT, 'archive.json');
	const dashboardPath = path.resolve(ROOT, 'dashboard.html');

	await mkdir(ROOT, { recursive: true });

	const settings = parseSettingsFile(await readJson(settingsPath));
	const trackedLists =
		settings.backlogList === null ? [settings.bugsList] : [settings.backlogList, settings.bugsList];
	logBoardSource(source);
	const { tasks, warnings: parseWarnings } = parseTrelloBoard(await loadBoardData(source), {
		trackedLists,
		milestones: settings.milestones.map((milestone) => ({ id: milestone.id, date: milestone.date })),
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

if (import.meta.main) {
	main().catch((error: unknown) => {
		const message = error instanceof Error ? error.message : String(error);
		console.error(message);
		process.exit(1);
	});
}
