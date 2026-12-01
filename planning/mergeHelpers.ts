import type { PlanningTask } from './parseHelpers';

type MilestoneDateConfig = {
	id: string;
	date: string;
	label?: string;
	/** When false, omit from per-milestone burndown charts. Default true. */
	burndown: boolean;
	/** When true, omit from dashboard tables/charts; date still anchors windows. Default false. */
	hidden: boolean;
};

type SettingsFile = {
	hoursPerWeek: number;
	trackedLists: string[];
	/** Exact Trello list name → milestone id (e.g. Release backlog → release). */
	listMilestones: Record<string, string>;
	milestones: MilestoneDateConfig[];
};

export type PlanningMilestone = {
	id: string;
	listName: string;
	date: string | null;
	burndown: boolean;
	hidden: boolean;
	totalHours: number;
	remainingHours: number;
	doneHours: number;
	taskCount: number;
	missingHoursCount: number;
};

export type PlanningTrackedList = {
	listName: string;
	totalHours: number;
	remainingHours: number;
	doneHours: number;
	taskCount: number;
	missingHoursCount: number;
};

type PlanningTotals = {
	totalHours: number;
	remainingHours: number;
	doneHours: number;
	missingHoursCount: number;
};

export type PlanningFile = {
	generatedAt: string;
	source: string;
	tasks: PlanningTask[];
	milestones: PlanningMilestone[];
	trackedLists: PlanningTrackedList[];
	totals: PlanningTotals;
};

type HistorySnapshot = {
	date: string;
	remainingHours: number;
	doneHours: number;
	totalHours: number;
	byMilestone: Record<string, { remainingHours: number; doneHours: number }>;
};

export type HistoryFile = {
	snapshots: HistorySnapshot[];
};

type ListAccumulator = {
	listNames: Set<string>;
	totalHours: number;
	remainingHours: number;
	doneHours: number;
	taskCount: number;
	missingHoursCount: number;
};

function emptyAccumulator(): ListAccumulator {
	return {
		listNames: new Set(),
		totalHours: 0,
		remainingHours: 0,
		doneHours: 0,
		taskCount: 0,
		missingHoursCount: 0,
	};
}

function addTask(acc: ListAccumulator, task: PlanningTask): void {
	acc.listNames.add(task.listName);
	acc.taskCount += 1;
	if (task.hours === null) {
		/** Closed work without an estimate is done; only open cards need an hour label. */
		if (!task.closed) {
			acc.missingHoursCount += 1;
		}
		return;
	}
	acc.totalHours += task.hours;
	if (task.closed) {
		acc.doneHours += task.hours;
	} else {
		acc.remainingHours += task.hours;
	}
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requireOptionalBooleanField(raw: Record<string, unknown>, key: string, milestoneId: string): void {
	const value = raw[key];
	if (value === undefined || typeof value === 'boolean') {
		return;
	}
	throw new Error(`settings.json milestone ${JSON.stringify(milestoneId)} ${key} must be a boolean`);
}

function parseMilestoneConfigs(rawMilestones: unknown[]): MilestoneDateConfig[] {
	const milestones: MilestoneDateConfig[] = [];
	for (const raw of rawMilestones) {
		if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.date !== 'string') {
			throw new Error('Each milestone requires id and date strings');
		}
		requireOptionalBooleanField(raw, 'burndown', raw.id);
		requireOptionalBooleanField(raw, 'hidden', raw.id);
		const entry: MilestoneDateConfig = {
			id: raw.id,
			date: raw.date,
			burndown: raw.burndown !== false,
			hidden: raw.hidden === true,
		};
		if (typeof raw.label === 'string') {
			entry.label = raw.label;
		}
		milestones.push(entry);
	}
	return milestones;
}

function parseListMilestoneMap(rawListMilestones: unknown, milestoneIds: ReadonlySet<string>): Record<string, string> {
	if (rawListMilestones === undefined) {
		return {};
	}
	if (!isRecord(rawListMilestones)) {
		throw new Error('settings.json listMilestones must be an object of list name → milestone id');
	}
	const listMilestones: Record<string, string> = {};
	for (const [listName, milestoneId] of Object.entries(rawListMilestones)) {
		if (typeof milestoneId !== 'string' || milestoneId === '') {
			throw new Error(`settings.json listMilestones[${JSON.stringify(listName)}] must be a milestone id string`);
		}
		if (!milestoneIds.has(milestoneId)) {
			throw new Error(
				`settings.json listMilestones[${JSON.stringify(listName)}] references unknown milestone ${JSON.stringify(milestoneId)}`,
			);
		}
		listMilestones[listName] = milestoneId;
	}
	return listMilestones;
}

export function parseSettingsFile(data: unknown): SettingsFile {
	if (!isRecord(data) || !Array.isArray(data.milestones)) {
		throw new Error('settings.json must contain milestones[]');
	}
	if (typeof data.hoursPerWeek !== 'number' || !(data.hoursPerWeek > 0)) {
		throw new Error('settings.json hoursPerWeek must be a positive number');
	}
	if (!Array.isArray(data.trackedLists) || data.trackedLists.some((name) => typeof name !== 'string')) {
		throw new Error('settings.json trackedLists must be an array of strings');
	}

	const milestones = parseMilestoneConfigs(data.milestones);
	const milestoneIds = new Set(milestones.map((milestone) => milestone.id));
	return {
		hoursPerWeek: data.hoursPerWeek,
		trackedLists: data.trackedLists,
		listMilestones: parseListMilestoneMap(data.listMilestones, milestoneIds),
		milestones,
	};
}

function parseByMilestoneMap(rawByMilestone: Record<string, unknown>): HistorySnapshot['byMilestone'] {
	const byMilestone: HistorySnapshot['byMilestone'] = {};
	for (const [id, value] of Object.entries(rawByMilestone)) {
		if (!isRecord(value) || typeof value.remainingHours !== 'number' || typeof value.doneHours !== 'number') {
			throw new Error(`Invalid byMilestone entry for ${id}`);
		}
		byMilestone[id] = {
			remainingHours: value.remainingHours,
			doneHours: value.doneHours,
		};
	}
	return byMilestone;
}

function isHistorySnapshotShape(raw: Record<string, unknown>): boolean {
	return (
		typeof raw.date === 'string' &&
		typeof raw.remainingHours === 'number' &&
		typeof raw.doneHours === 'number' &&
		typeof raw.totalHours === 'number' &&
		isRecord(raw.byMilestone)
	);
}

function parseHistorySnapshot(raw: unknown): HistorySnapshot {
	if (!isRecord(raw) || !isHistorySnapshotShape(raw)) {
		throw new Error('Invalid history snapshot');
	}
	return {
		date: raw.date as string,
		remainingHours: raw.remainingHours as number,
		doneHours: raw.doneHours as number,
		totalHours: raw.totalHours as number,
		byMilestone: parseByMilestoneMap(raw.byMilestone as Record<string, unknown>),
	};
}

export function parseHistoryFile(data: unknown): HistoryFile {
	if (data === null || data === undefined) {
		return { snapshots: [] };
	}
	if (!isRecord(data) || !Array.isArray(data.snapshots)) {
		throw new Error('history.json must contain snapshots[]');
	}
	return { snapshots: data.snapshots.map((raw) => parseHistorySnapshot(raw)) };
}

export function buildPlanningFile(input: {
	tasks: PlanningTask[];
	milestoneDates: MilestoneDateConfig[];
	trackedLists: string[];
	generatedAt: string;
	source: string;
}): { planning: PlanningFile; warnings: string[] } {
	const trackedSet = new Set(input.trackedLists);
	const configuredMilestoneIds = new Set(input.milestoneDates.map((milestone) => milestone.id));
	const relevantTasks = input.tasks.filter(
		(task) =>
			(task.milestoneId !== null && configuredMilestoneIds.has(task.milestoneId)) ||
			(task.milestoneId === null && trackedSet.has(task.listName)),
	);

	const milestoneAcc = new Map<string, ListAccumulator>();
	const trackedAcc = new Map<string, ListAccumulator>();

	for (const task of relevantTasks) {
		if (task.milestoneId) {
			const acc = milestoneAcc.get(task.milestoneId) ?? emptyAccumulator();
			addTask(acc, task);
			milestoneAcc.set(task.milestoneId, acc);
			continue;
		}
		const acc = trackedAcc.get(task.listName) ?? emptyAccumulator();
		addTask(acc, task);
		trackedAcc.set(task.listName, acc);
	}

	const warnings: string[] = [];
	const milestones: PlanningMilestone[] = input.milestoneDates.map((config) => {
		const acc = milestoneAcc.get(config.id);
		const displayName = config.label ?? config.id;
		if (!acc) {
			warnings.push(`settings.json id ${config.id} has no matching open Trello list`);
			return {
				id: config.id,
				listName: displayName,
				date: config.date,
				burndown: config.burndown,
				hidden: config.hidden,
				totalHours: 0,
				remainingHours: 0,
				doneHours: 0,
				taskCount: 0,
				missingHoursCount: 0,
			};
		}
		return {
			id: config.id,
			listName: displayName,
			date: config.date,
			burndown: config.burndown,
			hidden: config.hidden,
			totalHours: acc.totalHours,
			remainingHours: acc.remainingHours,
			doneHours: acc.doneHours,
			taskCount: acc.taskCount,
			missingHoursCount: acc.missingHoursCount,
		};
	});

	const trackedLists: PlanningTrackedList[] = [];
	for (const listName of input.trackedLists) {
		const acc = trackedAcc.get(listName);
		if (!acc) {
			warnings.push(`trackedLists entry ${JSON.stringify(listName)} has no matching open Trello list`);
			continue;
		}
		trackedLists.push({
			listName,
			totalHours: acc.totalHours,
			remainingHours: acc.remainingHours,
			doneHours: acc.doneHours,
			taskCount: acc.taskCount,
			missingHoursCount: acc.missingHoursCount,
		});
	}

	/** Capacity totals are milestone work only; tracked lists (e.g. Backlog) are informational. */
	const totals = relevantTasks.reduce<PlanningTotals>(
		(sum, task) => {
			if (task.milestoneId === null) {
				return sum;
			}
			if (task.hours === null) {
				if (!task.closed) {
					sum.missingHoursCount += 1;
				}
				return sum;
			}
			sum.totalHours += task.hours;
			if (task.closed) {
				sum.doneHours += task.hours;
			} else {
				sum.remainingHours += task.hours;
			}
			return sum;
		},
		{ totalHours: 0, remainingHours: 0, doneHours: 0, missingHoursCount: 0 },
	);

	return {
		planning: {
			generatedAt: input.generatedAt,
			source: input.source,
			tasks: relevantTasks,
			milestones,
			trackedLists,
			totals,
		},
		warnings,
	};
}

export function utcDateString(isoTimestamp: string): string {
	return isoTimestamp.slice(0, 10);
}

export function upsertHistorySnapshot(history: HistoryFile, planning: PlanningFile, snapshotDate: string): HistoryFile {
	const byMilestone: HistorySnapshot['byMilestone'] = {};
	for (const milestone of planning.milestones) {
		byMilestone[milestone.id] = {
			remainingHours: milestone.remainingHours,
			doneHours: milestone.doneHours,
		};
	}

	const snapshot: HistorySnapshot = {
		date: snapshotDate,
		remainingHours: planning.totals.remainingHours,
		doneHours: planning.totals.doneHours,
		totalHours: planning.totals.totalHours,
		byMilestone,
	};

	const withoutSameDay = history.snapshots.filter((entry) => entry.date !== snapshotDate);
	return {
		snapshots: [...withoutSameDay, snapshot].sort((a, b) => a.date.localeCompare(b.date, 'en')),
	};
}

/** Daily archive row: numbers + labels only (no tasks, no HTML). */
type DashboardArchiveMilestone = {
	id: string;
	listName: string;
	date: string | null;
	burndown: boolean;
	hidden: boolean;
	totalHours: number;
	remainingHours: number;
	doneHours: number;
	taskCount: number;
	missingHoursCount: number;
};

type DashboardArchiveTrackedList = {
	listName: string;
	totalHours: number;
	remainingHours: number;
	doneHours: number;
	taskCount: number;
	missingHoursCount: number;
};

type DashboardArchiveTotals = {
	totalHours: number;
	remainingHours: number;
	doneHours: number;
	missingHoursCount: number;
};

export type DashboardArchiveDay = {
	date: string;
	generatedAt: string;
	source: string;
	hoursPerWeek: number;
	milestones: DashboardArchiveMilestone[];
	trackedLists: DashboardArchiveTrackedList[];
	totals: DashboardArchiveTotals;
};

export type DashboardArchiveFile = {
	days: DashboardArchiveDay[];
};

/** Snapshot planning aggregates for archives.json (layout is rebuilt on generate). */
export function toDashboardArchiveDay(input: {
	planning: PlanningFile;
	hoursPerWeek: number;
	date: string;
}): DashboardArchiveDay {
	return {
		date: input.date,
		generatedAt: input.planning.generatedAt,
		source: input.planning.source,
		hoursPerWeek: input.hoursPerWeek,
		milestones: input.planning.milestones.map((milestone) => ({
			id: milestone.id,
			listName: milestone.listName,
			date: milestone.date,
			burndown: milestone.burndown,
			hidden: milestone.hidden,
			totalHours: milestone.totalHours,
			remainingHours: milestone.remainingHours,
			doneHours: milestone.doneHours,
			taskCount: milestone.taskCount,
			missingHoursCount: milestone.missingHoursCount,
		})),
		trackedLists: input.planning.trackedLists.map((list) => ({
			listName: list.listName,
			totalHours: list.totalHours,
			remainingHours: list.remainingHours,
			doneHours: list.doneHours,
			taskCount: list.taskCount,
			missingHoursCount: list.missingHoursCount,
		})),
		totals: { ...input.planning.totals },
	};
}

/** Rebuild a PlanningFile shell from archive numbers (empty tasks). */
export function planningFromDashboardArchiveDay(day: DashboardArchiveDay): PlanningFile {
	return {
		generatedAt: day.generatedAt,
		source: day.source,
		tasks: [],
		milestones: day.milestones.map((milestone) => ({ ...milestone })),
		trackedLists: day.trackedLists.map((list) => ({ ...list })),
		totals: { ...day.totals },
	};
}

export function historyThroughDate(history: HistoryFile, date: string): HistoryFile {
	return {
		snapshots: history.snapshots.filter((snapshot) => snapshot.date <= date),
	};
}

function isFiniteNumber(value: unknown): value is number {
	return typeof value === 'number' && Number.isFinite(value);
}

function readFiniteNumbers<K extends string>(
	raw: Record<string, unknown>,
	keys: readonly K[],
): Record<K, number> | null {
	const out = {} as Record<K, number>;
	for (const key of keys) {
		const value = raw[key];
		if (!isFiniteNumber(value)) {
			return null;
		}
		out[key] = value;
	}
	return out;
}

function mapArchiveArray<T>(raw: unknown, parse: (entry: unknown) => T | null): T[] | null {
	if (!Array.isArray(raw)) {
		return null;
	}
	const items: T[] = [];
	for (const entry of raw) {
		const item = parse(entry);
		if (item === null) {
			return null;
		}
		items.push(item);
	}
	return items;
}

const ARCHIVE_TOTAL_KEYS = ['totalHours', 'remainingHours', 'doneHours', 'missingHoursCount'] as const;
const ARCHIVE_LIST_NUMBER_KEYS = [
	'totalHours',
	'remainingHours',
	'doneHours',
	'taskCount',
	'missingHoursCount',
] as const;

function parseArchiveTotals(raw: unknown): DashboardArchiveTotals | null {
	if (!isRecord(raw)) {
		return null;
	}
	return readFiniteNumbers(raw, ARCHIVE_TOTAL_KEYS);
}

function parseArchiveMilestone(raw: unknown): DashboardArchiveMilestone | null {
	if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.listName !== 'string') {
		return null;
	}
	if (raw.date !== null && typeof raw.date !== 'string') {
		return null;
	}
	if (typeof raw.burndown !== 'boolean' || typeof raw.hidden !== 'boolean') {
		return null;
	}
	const numbers = readFiniteNumbers(raw, ARCHIVE_LIST_NUMBER_KEYS);
	if (numbers === null) {
		return null;
	}
	return {
		id: raw.id,
		listName: raw.listName,
		date: raw.date,
		burndown: raw.burndown,
		hidden: raw.hidden,
		...numbers,
	};
}

function parseArchiveTrackedList(raw: unknown): DashboardArchiveTrackedList | null {
	if (!isRecord(raw) || typeof raw.listName !== 'string') {
		return null;
	}
	const numbers = readFiniteNumbers(raw, ARCHIVE_LIST_NUMBER_KEYS);
	if (numbers === null) {
		return null;
	}
	return {
		listName: raw.listName,
		...numbers,
	};
}

function parseArchiveDayHeader(
	raw: Record<string, unknown>,
): Pick<DashboardArchiveDay, 'date' | 'generatedAt' | 'source' | 'hoursPerWeek'> | null {
	if (
		typeof raw.date !== 'string' ||
		typeof raw.generatedAt !== 'string' ||
		typeof raw.source !== 'string' ||
		!isFiniteNumber(raw.hoursPerWeek) ||
		!(raw.hoursPerWeek > 0)
	) {
		return null;
	}
	return {
		date: raw.date,
		generatedAt: raw.generatedAt,
		source: raw.source,
		hoursPerWeek: raw.hoursPerWeek,
	};
}

function parseDashboardArchiveDay(raw: unknown): DashboardArchiveDay | null {
	if (!isRecord(raw)) {
		return null;
	}
	const header = parseArchiveDayHeader(raw);
	const totals = parseArchiveTotals(raw.totals);
	const milestones = mapArchiveArray(raw.milestones, parseArchiveMilestone);
	const trackedLists = mapArchiveArray(raw.trackedLists, parseArchiveTrackedList);
	if (header === null || totals === null || milestones === null || trackedLists === null) {
		return null;
	}
	return {
		...header,
		milestones,
		trackedLists,
		totals,
	};
}

export function parseDashboardArchiveFile(data: unknown): DashboardArchiveFile {
	if (data === null || data === undefined) {
		return { days: [] };
	}
	if (!isRecord(data) || !Array.isArray(data.days)) {
		throw new Error('archives.json must contain days[]');
	}
	const days: DashboardArchiveDay[] = [];
	for (const raw of data.days) {
		const day = parseDashboardArchiveDay(raw);
		if (day === null) {
			throw new Error('Invalid dashboard archive day');
		}
		days.push(day);
	}
	return { days: days.sort((a, b) => a.date.localeCompare(b.date, 'en')) };
}

/** Keep one entry per UTC date; same-day generate replaces that day. */
export function upsertDashboardArchiveDay(
	archive: DashboardArchiveFile,
	day: DashboardArchiveDay,
): DashboardArchiveFile {
	const withoutSameDay = archive.days.filter((entry) => entry.date !== day.date);
	return {
		days: [...withoutSameDay, day].sort((a, b) => a.date.localeCompare(b.date, 'en')),
	};
}
