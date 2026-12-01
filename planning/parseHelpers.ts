const HOURS_LABEL = /^(\d+)u$/;
const MILESTONE_ID = /^(\d+\.\d+\.\d+)\b/;
const NEEDS_VERIFICATION = /^Needs Verification\b/i;

export type PlanningTask = {
	idShort: number;
	name: string;
	hours: number | null;
	listName: string;
	milestoneId: string | null;
	closed: boolean;
};

type ParsedBoard = {
	tasks: PlanningTask[];
	skippedUntrackedLists: string[];
	warnings: string[];
};

type TrelloLabel = {
	name: string;
};

type TrelloList = {
	id: string;
	name: string;
	closed: boolean;
};

type TrelloCard = {
	id: string;
	idShort: number;
	name: string;
	idList: string;
	closed: boolean;
	labels: TrelloLabel[];
};

export function parseHoursFromLabels(labels: ReadonlyArray<{ name: string }>): number | null {
	for (const label of labels) {
		const match = HOURS_LABEL.exec(label.name);
		if (match) {
			return Number(match[1]);
		}
	}
	return null;
}

function escapeRegExp(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Semver list prefix, or a configured settings milestone id at the start of the list name. */
export function parseMilestoneId(listName: string, configuredIds: ReadonlyArray<string> = []): string | null {
	const match = MILESTONE_ID.exec(listName);
	if (match?.[1]) {
		return match[1];
	}

	const sortedIds = [...configuredIds].sort((a, b) => b.length - a.length);
	for (const id of sortedIds) {
		if (id === '') {
			continue;
		}
		const configured = new RegExp(`^${escapeRegExp(id)}(?:\\b|$)`);
		if (configured.test(listName)) {
			return id;
		}
	}
	return null;
}

/** Milestone from list name prefix, configured id, or explicit list→milestone map. */
function resolveListMilestoneId(
	listName: string,
	configuredIds: ReadonlyArray<string> = [],
	listMilestones: Readonly<Record<string, string>> = {},
): string | null {
	return listMilestones[listName] ?? parseMilestoneId(listName, configuredIds);
}

/** Open X.Y.Z Trello lists whose id is not in settings milestones. */
function findUnconfiguredOpenMilestoneLists(
	lists: ReadonlyArray<{ name: string; closed: boolean }>,
	configuredIds: ReadonlyArray<string>,
): Array<{ id: string; listName: string }> {
	const configured = new Set(configuredIds);
	const missing: Array<{ id: string; listName: string }> = [];
	for (const list of lists) {
		if (list.closed) {
			continue;
		}
		const match = MILESTONE_ID.exec(list.name);
		const id = match?.[1];
		if (!id || configured.has(id)) {
			continue;
		}
		missing.push({ id, listName: list.name });
	}
	return missing.sort((a, b) => a.id.localeCompare(b.id, 'en'));
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseList(value: unknown): TrelloList | null {
	if (!isRecord(value)) {
		return null;
	}
	if (typeof value.id !== 'string' || typeof value.name !== 'string' || typeof value.closed !== 'boolean') {
		return null;
	}
	return { id: value.id, name: value.name, closed: value.closed };
}

function readCardLabels(labels: unknown[]): TrelloLabel[] {
	const parsed: TrelloLabel[] = [];
	for (const label of labels) {
		if (isRecord(label) && typeof label.name === 'string') {
			parsed.push({ name: label.name });
		}
	}
	return parsed;
}

function isTrelloCardShape(value: Record<string, unknown>): boolean {
	return (
		typeof value.id === 'string' &&
		typeof value.idShort === 'number' &&
		typeof value.name === 'string' &&
		typeof value.idList === 'string' &&
		typeof value.closed === 'boolean' &&
		Array.isArray(value.labels)
	);
}

function parseCard(value: unknown): TrelloCard | null {
	if (!isRecord(value) || !isTrelloCardShape(value)) {
		return null;
	}
	return {
		id: value.id as string,
		idShort: value.idShort as number,
		name: value.name as string,
		idList: value.idList as string,
		closed: value.closed as boolean,
		labels: readCardLabels(value.labels as unknown[]),
	};
}

function indexListsById(rawLists: unknown[]): Map<string, TrelloList> {
	const listById = new Map<string, TrelloList>();
	for (const rawList of rawLists) {
		const list = parseList(rawList);
		if (list) {
			listById.set(list.id, list);
		}
	}
	return listById;
}

function collectSkippedUntrackedLists(
	lists: Iterable<TrelloList>,
	milestoneIds: ReadonlyArray<string>,
	listMilestones: Readonly<Record<string, string>>,
	trackedSet: ReadonlySet<string>,
): string[] {
	return [...lists]
		.filter(
			(list) =>
				!list.closed &&
				resolveListMilestoneId(list.name, milestoneIds, listMilestones) === null &&
				!trackedSet.has(list.name),
		)
		.map((list) => list.name)
		.sort((a, b) => a.localeCompare(b, 'en'));
}

function assertConfiguredMilestoneLists(lists: Iterable<TrelloList>, milestoneIds: ReadonlyArray<string>): void {
	const unconfiguredMilestoneLists = findUnconfiguredOpenMilestoneLists([...lists], milestoneIds);
	if (unconfiguredMilestoneLists.length === 0) {
		return;
	}
	throw new Error(
		`Open Trello milestone list(s) missing from settings.json milestones: ${unconfiguredMilestoneLists
			.map((entry) => `${entry.id} (${entry.listName})`)
			.join(', ')}`,
	);
}

type BoardParseCounters = {
	missingHoursCount: number;
	skippedClosedListCards: number;
	skippedUntrackedListCards: number;
};

function appendBoardParseWarnings(
	warnings: string[],
	counters: BoardParseCounters,
	skippedUntrackedLists: ReadonlyArray<string>,
): void {
	if (counters.missingHoursCount > 0) {
		warnings.push(`${counters.missingHoursCount} open-list card(s) have no hour label (^(\\d+)u$)`);
	}
	if (counters.skippedClosedListCards > 0) {
		warnings.push(`Skipped ${counters.skippedClosedListCards} card(s) on closed lists`);
	}
	if (counters.skippedUntrackedListCards > 0) {
		warnings.push(
			`Skipped ${counters.skippedUntrackedListCards} card(s) on untracked lists: ${skippedUntrackedLists.join(', ')}`,
		);
	}
}

function tryBuildPlanningTask(input: {
	card: TrelloCard;
	list: TrelloList;
	milestoneIds: ReadonlyArray<string>;
	listMilestones: Readonly<Record<string, string>>;
	trackedSet: ReadonlySet<string>;
	mappedListNames: ReadonlySet<string>;
	counters: BoardParseCounters;
}): PlanningTask | null {
	const { card, list, counters } = input;
	if (list.closed) {
		counters.skippedClosedListCards += 1;
		return null;
	}

	/** Programmer-done, awaiting review — excluded from capacity planning. */
	if (NEEDS_VERIFICATION.test(list.name)) {
		counters.skippedUntrackedListCards += 1;
		return null;
	}

	const milestoneId = resolveListMilestoneId(list.name, input.milestoneIds, input.listMilestones);
	if (milestoneId === null && !input.trackedSet.has(list.name) && !input.mappedListNames.has(list.name)) {
		counters.skippedUntrackedListCards += 1;
		return null;
	}

	const hours = parseHoursFromLabels(card.labels);
	if (hours === null && !card.closed) {
		counters.missingHoursCount += 1;
	}

	return {
		idShort: card.idShort,
		name: card.name,
		hours,
		listName: list.name,
		milestoneId,
		closed: card.closed,
	};
}

export function parseTrelloBoard(
	data: unknown,
	options: {
		/** Exact Trello list names kept without a milestone id (backlog, bugs). */
		trackedLists?: ReadonlyArray<string>;
		milestoneIds?: ReadonlyArray<string>;
		listMilestones?: Readonly<Record<string, string>>;
	},
): ParsedBoard {
	if (!isRecord(data)) {
		throw new Error('Trello export must be a JSON object');
	}
	if (!Array.isArray(data.cards) || !Array.isArray(data.lists)) {
		throw new Error('Trello export must include cards[] and lists[]');
	}

	const trackedSet = new Set(options.trackedLists ?? []);
	const milestoneIds = options.milestoneIds ?? [];
	const listMilestones = options.listMilestones ?? {};
	const mappedListNames = new Set(Object.keys(listMilestones));
	const listById = indexListsById(data.lists);
	const warnings: string[] = [];
	const tasks: PlanningTask[] = [];
	const counters: BoardParseCounters = {
		missingHoursCount: 0,
		skippedClosedListCards: 0,
		skippedUntrackedListCards: 0,
	};

	for (const rawCard of data.cards) {
		const card = parseCard(rawCard);
		if (!card) {
			continue;
		}
		const list = listById.get(card.idList);
		if (!list) {
			warnings.push(`Card #${card.idShort} references unknown list ${card.idList}`);
			continue;
		}
		const task = tryBuildPlanningTask({
			card,
			list,
			milestoneIds,
			listMilestones,
			trackedSet,
			mappedListNames,
			counters,
		});
		if (task) {
			tasks.push(task);
		}
	}

	const skippedUntrackedLists = collectSkippedUntrackedLists(
		listById.values(),
		milestoneIds,
		listMilestones,
		trackedSet,
	);
	assertConfiguredMilestoneLists(listById.values(), milestoneIds);
	appendBoardParseWarnings(warnings, counters, skippedUntrackedLists);

	return { tasks, skippedUntrackedLists, warnings };
}
