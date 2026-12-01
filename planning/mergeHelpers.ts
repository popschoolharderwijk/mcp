import type { PlanningTask } from './parseHelpers';

export type MilestoneDateConfig = {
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
	/** Exact Trello list name for the informational backlog (not capacity). Optional. */
	backlogList: string | null;
	/** Exact Trello list name for bugs/requests (counts toward capacity). Required. */
	bugsList: string;
	/** Exact Trello list name → milestone id (e.g. Release backlog → release). */
	listMilestones: Record<string, string>;
	/** Milestone id that ends the main burndown chart (capacity + desired). */
	burndownEnd: string;
	milestones: MilestoneDateConfig[];
};

/** open + total; done = total - open (never stored). */
type Progress = {
	open: number;
	total: number;
};

type TaskStats = Progress & {
	/** Open cards without an hour label. */
	missing: number;
};

export type AggregateStats = {
	hours: Progress;
	tasks: TaskStats;
};

export type PlanningMilestone = {
	id: string;
	list: string;
	date: string | null;
	burndown: boolean;
	hidden: boolean;
} & AggregateStats;

export type PlanningFile = {
	generatedAt: string;
	tasks: PlanningTask[];
	milestones: PlanningMilestone[];
	/** Informational only; not capacity. Null when unset or missing on the board. */
	backlog: AggregateStats | null;
	/** Counts toward capacity totals and burndown. Empty when the Trello list is missing. */
	bugs: AggregateStats;
};

/** Milestone aggregates; display name + chart flags come from settings at render time. */
type ArchiveMilestone = {
	id: string;
	date: string | null;
} & AggregateStats;

export type ArchiveDay = {
	at: string;
	hoursPerWeek: number;
	milestones: ArchiveMilestone[];
	/** Informational only; not capacity. Null when unset or missing on the board. */
	backlog: AggregateStats | null;
	/** Counts toward capacity totals and burndown. */
	bugs: AggregateStats;
};

export type ArchiveFile = {
	days: ArchiveDay[];
};

type ListAccumulator = {
	hours: Progress;
	tasks: TaskStats;
};

export function progressDone(progress: Progress): number {
	return progress.total - progress.open;
}

function emptyAggregateStats(): AggregateStats {
	return {
		hours: { open: 0, total: 0 },
		tasks: { open: 0, total: 0, missing: 0 },
	};
}

function sumAggregateStats(items: ReadonlyArray<AggregateStats>): AggregateStats {
	return items.reduce<AggregateStats>(
		(sum, item) => ({
			hours: {
				open: sum.hours.open + item.hours.open,
				total: sum.hours.total + item.hours.total,
			},
			tasks: {
				open: sum.tasks.open + item.tasks.open,
				total: sum.tasks.total + item.tasks.total,
				missing: sum.tasks.missing + item.tasks.missing,
			},
		}),
		emptyAggregateStats(),
	);
}

/** Milestone aggregates plus bugs (backlog excluded). */
export function sumCapacityStats(input: {
	milestones: ReadonlyArray<AggregateStats>;
	bugs: AggregateStats;
}): AggregateStats {
	return sumAggregateStats([...input.milestones, input.bugs]);
}

function emptyAccumulator(): ListAccumulator {
	return {
		hours: { open: 0, total: 0 },
		tasks: { open: 0, total: 0, missing: 0 },
	};
}

function addTask(acc: ListAccumulator, task: PlanningTask): void {
	acc.tasks.total += 1;
	if (!task.closed) {
		acc.tasks.open += 1;
	}
	if (task.hours === null) {
		/** Closed work without an estimate is done; only open cards need an hour label. */
		if (!task.closed) {
			acc.tasks.missing += 1;
		}
		return;
	}
	acc.hours.total += task.hours;
	if (!task.closed) {
		acc.hours.open += task.hours;
	}
}

function statsFromAccumulator(acc: ListAccumulator): AggregateStats {
	return {
		hours: { ...acc.hours },
		tasks: { ...acc.tasks },
	};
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

function parseOptionalListName(data: Record<string, unknown>, key: string): string | null {
	const value = data[key];
	if (value === undefined || value === null) {
		return null;
	}
	if (typeof value !== 'string' || value === '') {
		throw new Error(`settings.json ${key} must be a non-empty Trello list name string`);
	}
	return value;
}

function trackedExtraListNames(input: { backlogList: string | null; bugsList: string }): string[] {
	return input.backlogList === null ? [input.bugsList] : [input.backlogList, input.bugsList];
}

function finalizeOptionalListStats(
	listName: string | null,
	settingKey: string,
	acc: ListAccumulator,
	seen: boolean,
	warnings: string[],
): AggregateStats | null {
	if (listName === null) {
		return null;
	}
	if (!seen) {
		warnings.push(`settings.json ${settingKey} ${JSON.stringify(listName)} has no matching open Trello list`);
		return null;
	}
	return statsFromAccumulator(acc);
}

function finalizeRequiredListStats(
	listName: string,
	settingKey: string,
	acc: ListAccumulator,
	seen: boolean,
	warnings: string[],
): AggregateStats {
	if (!seen) {
		warnings.push(`settings.json ${settingKey} ${JSON.stringify(listName)} has no matching open Trello list`);
		return emptyAggregateStats();
	}
	return statsFromAccumulator(acc);
}

function parseRequiredListName(data: Record<string, unknown>, key: string): string {
	const value = parseOptionalListName(data, key);
	if (value === null) {
		throw new Error(`settings.json ${key} must be a non-empty Trello list name string`);
	}
	return value;
}

export function parseSettingsFile(data: unknown): SettingsFile {
	if (!isRecord(data) || !Array.isArray(data.milestones)) {
		throw new Error('settings.json must contain milestones[]');
	}
	if (typeof data.hoursPerWeek !== 'number' || !(data.hoursPerWeek > 0)) {
		throw new Error('settings.json hoursPerWeek must be a positive number');
	}
	const milestones = parseMilestoneConfigs(data.milestones);
	const milestoneIds = new Set(milestones.map((milestone) => milestone.id));
	if (typeof data.burndownEnd !== 'string' || data.burndownEnd === '') {
		throw new Error('settings.json burndownEnd must be a milestone id string');
	}
	if (!milestoneIds.has(data.burndownEnd)) {
		throw new Error(`settings.json burndownEnd references unknown milestone ${JSON.stringify(data.burndownEnd)}`);
	}
	const backlogList = parseOptionalListName(data, 'backlog');
	const bugsList = parseRequiredListName(data, 'bugs');
	return {
		hoursPerWeek: data.hoursPerWeek,
		backlogList,
		bugsList,
		listMilestones: parseListMilestoneMap(data.listMilestones, milestoneIds),
		burndownEnd: data.burndownEnd,
		milestones,
	};
}

export function buildPlanningFile(input: {
	tasks: PlanningTask[];
	milestoneDates: MilestoneDateConfig[];
	backlogList: string | null;
	bugsList: string;
	generatedAt: string;
}): { planning: PlanningFile; warnings: string[] } {
	const configuredMilestoneIds = new Set(input.milestoneDates.map((milestone) => milestone.id));
	const extraLists = new Set(trackedExtraListNames(input));
	const relevantTasks = input.tasks.filter(
		(task) =>
			(task.milestoneId !== null && configuredMilestoneIds.has(task.milestoneId)) ||
			(task.milestoneId === null && extraLists.has(task.listName)),
	);

	const milestoneAcc = new Map<string, ListAccumulator>();
	const backlogAcc = emptyAccumulator();
	const bugsAcc = emptyAccumulator();
	let backlogSeen = false;
	let bugsSeen = false;

	for (const task of relevantTasks) {
		if (task.milestoneId) {
			const acc = milestoneAcc.get(task.milestoneId) ?? emptyAccumulator();
			addTask(acc, task);
			milestoneAcc.set(task.milestoneId, acc);
			continue;
		}
		if (task.listName === input.bugsList) {
			addTask(bugsAcc, task);
			bugsSeen = true;
			continue;
		}
		addTask(backlogAcc, task);
		backlogSeen = true;
	}

	const warnings: string[] = [];
	const milestones: PlanningMilestone[] = input.milestoneDates.map((config) => {
		const acc = milestoneAcc.get(config.id);
		const displayName = config.label ?? config.id;
		if (!acc) {
			warnings.push(`settings.json id ${config.id} has no matching open Trello list`);
			return {
				id: config.id,
				list: displayName,
				date: config.date,
				burndown: config.burndown,
				hidden: config.hidden,
				...emptyAggregateStats(),
			};
		}
		return {
			id: config.id,
			list: displayName,
			date: config.date,
			burndown: config.burndown,
			hidden: config.hidden,
			...statsFromAccumulator(acc),
		};
	});

	const backlog = finalizeOptionalListStats(input.backlogList, 'backlog', backlogAcc, backlogSeen, warnings);
	const bugs = finalizeRequiredListStats(input.bugsList, 'bugs', bugsAcc, bugsSeen, warnings);

	return {
		planning: {
			generatedAt: input.generatedAt,
			tasks: relevantTasks,
			milestones,
			backlog,
			bugs,
		},
		warnings,
	};
}

export function utcDateString(isoTimestamp: string): string {
	return isoTimestamp.slice(0, 10);
}

export function archiveDayDate(day: Pick<ArchiveDay, 'at'>): string {
	return utcDateString(day.at);
}

function cloneAggregateStats(stats: AggregateStats): AggregateStats {
	return {
		hours: { ...stats.hours },
		tasks: { ...stats.tasks },
	};
}

/** Snapshot planning aggregates for archive.json. */
export function toArchiveDay(input: { planning: PlanningFile; hoursPerWeek: number }): ArchiveDay {
	return {
		at: input.planning.generatedAt,
		hoursPerWeek: input.hoursPerWeek,
		milestones: input.planning.milestones.map((milestone) => ({
			id: milestone.id,
			date: milestone.date,
			hours: { ...milestone.hours },
			tasks: { ...milestone.tasks },
		})),
		backlog: input.planning.backlog === null ? null : cloneAggregateStats(input.planning.backlog),
		bugs: cloneAggregateStats(input.planning.bugs),
	};
}

type MilestoneFlags = Pick<MilestoneDateConfig, 'id' | 'label' | 'burndown' | 'hidden'>;

/** Rebuild a PlanningFile shell from archive numbers; label/burndown/hidden from current settings. */
export function planningFromArchiveDay(
	day: ArchiveDay,
	settingsMilestones: ReadonlyArray<MilestoneFlags>,
): PlanningFile {
	const flagsById = new Map(settingsMilestones.map((milestone) => [milestone.id, milestone]));
	return {
		generatedAt: day.at,
		tasks: [],
		milestones: day.milestones.map((milestone) => {
			const flags = flagsById.get(milestone.id);
			return {
				id: milestone.id,
				list: flags?.label ?? milestone.id,
				date: milestone.date,
				burndown: flags?.burndown !== false,
				hidden: flags?.hidden === true,
				hours: { ...milestone.hours },
				tasks: { ...milestone.tasks },
			};
		}),
		backlog: day.backlog === null ? null : cloneAggregateStats(day.backlog),
		bugs: cloneAggregateStats(day.bugs),
	};
}

export function archiveDaysThroughDate(archive: ArchiveFile, date: string): ArchiveFile {
	return {
		days: archive.days.filter((day) => archiveDayDate(day) <= date),
	};
}

function isFiniteNumber(value: unknown): value is number {
	return typeof value === 'number' && Number.isFinite(value);
}

function parseProgress(raw: unknown): Progress | null {
	if (!isRecord(raw) || !isFiniteNumber(raw.open) || !isFiniteNumber(raw.total)) {
		return null;
	}
	return { open: raw.open, total: raw.total };
}

function parseTaskStats(raw: unknown): TaskStats | null {
	const progress = parseProgress(raw);
	if (progress === null || !isRecord(raw) || !isFiniteNumber(raw.missing)) {
		return null;
	}
	return { ...progress, missing: raw.missing };
}

function parseAggregateStats(raw: Record<string, unknown>): AggregateStats | null {
	const hours = parseProgress(raw.hours);
	const tasks = parseTaskStats(raw.tasks);
	if (hours === null || tasks === null) {
		return null;
	}
	return { hours, tasks };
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

function parseArchiveMilestone(raw: unknown): ArchiveMilestone | null {
	if (!isRecord(raw) || typeof raw.id !== 'string') {
		return null;
	}
	if (raw.date !== null && typeof raw.date !== 'string') {
		return null;
	}
	const stats = parseAggregateStats(raw);
	if (stats === null) {
		return null;
	}
	return {
		id: raw.id,
		date: raw.date,
		...stats,
	};
}

function parseArchiveOptionalStats(raw: unknown): AggregateStats | null | undefined {
	if (raw === undefined || raw === null) {
		return null;
	}
	if (!isRecord(raw)) {
		return undefined;
	}
	return parseAggregateStats(raw) ?? undefined;
}

function parseArchiveRequiredStats(raw: unknown): AggregateStats | null {
	if (!isRecord(raw)) {
		return null;
	}
	return parseAggregateStats(raw);
}

function parseArchiveDay(raw: unknown): ArchiveDay | null {
	if (!isRecord(raw)) {
		return null;
	}
	if (typeof raw.at !== 'string' || !isFiniteNumber(raw.hoursPerWeek) || !(raw.hoursPerWeek > 0)) {
		return null;
	}
	const milestones = mapArchiveArray(raw.milestones, parseArchiveMilestone);
	const backlog = parseArchiveOptionalStats(raw.backlog);
	const bugs = parseArchiveRequiredStats(raw.bugs);
	if (milestones === null || backlog === undefined || bugs === null) {
		return null;
	}
	return {
		at: raw.at,
		hoursPerWeek: raw.hoursPerWeek,
		milestones,
		backlog,
		bugs,
	};
}

export function parseArchiveFile(data: unknown): ArchiveFile {
	if (data === null || data === undefined) {
		return { days: [] };
	}
	if (!isRecord(data) || !Array.isArray(data.days)) {
		throw new Error('archive.json must contain days[]');
	}
	const days: ArchiveDay[] = [];
	for (const raw of data.days) {
		const day = parseArchiveDay(raw);
		if (day === null) {
			throw new Error('Invalid archive day');
		}
		days.push(day);
	}
	return {
		days: days.sort((a, b) => archiveDayDate(a).localeCompare(archiveDayDate(b), 'en')),
	};
}

/** Keep one entry per UTC date from `at`; same-day generate replaces that day. */
export function upsertArchiveDay(archive: ArchiveFile, day: ArchiveDay): ArchiveFile {
	const dayDate = archiveDayDate(day);
	const withoutSameDay = archive.days.filter((entry) => archiveDayDate(entry) !== dayDate);
	return {
		days: [...withoutSameDay, day].sort((a, b) => archiveDayDate(a).localeCompare(archiveDayDate(b), 'en')),
	};
}
