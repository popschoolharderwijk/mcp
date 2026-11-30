import type { AgendaDataState } from '@/lib/agenda/useAgendaDataHelpers';
import { indexById } from '@/lib/collections';

export interface AgendaReloadChangeSummary {
	added: number;
	removed: number;
	updated: number;
}

function sortedIdsEqual(left: string[] | undefined, right: string[] | undefined): boolean {
	const a = (left ?? []).toSorted();
	const b = (right ?? []).toSorted();
	return a.length === b.length && a.every((id, index) => id === b[index]);
}

function countRowChanges<T extends { id: string; updated_at: string }>(
	prev: readonly T[],
	next: readonly T[],
	isUpdatedExtra?: (before: T, after: T) => boolean,
): AgendaReloadChangeSummary {
	const prevById = indexById([...prev]);
	const nextById = indexById([...next]);
	let added = 0;
	let removed = 0;
	let updated = 0;

	for (const id of nextById.keys()) {
		if (!prevById.has(id)) added += 1;
	}

	for (const [id, before] of prevById) {
		const after = nextById.get(id);
		if (!after) {
			removed += 1;
			continue;
		}
		if (before.updated_at !== after.updated_at || isUpdatedExtra?.(before, after)) {
			updated += 1;
		}
	}

	return { added, removed, updated };
}

/** Count event/deviation adds, updates, and removes between two agenda loads. */
export function countAgendaDataChanges(prev: AgendaDataState, next: AgendaDataState): AgendaReloadChangeSummary {
	const events = countRowChanges(
		prev.agendaEvents,
		next.agendaEvents,
		(before, after) =>
			!sortedIdsEqual(
				prev.participantUserIdsByEventId.get(before.id),
				next.participantUserIdsByEventId.get(after.id),
			),
	);
	const deviations = countRowChanges(prev.deviations, next.deviations);
	return {
		added: events.added + deviations.added,
		removed: events.removed + deviations.removed,
		updated: events.updated + deviations.updated,
	};
}

/** Dutch toast copy for a toolbar agenda reload. */
export function formatAgendaReloadToast(summary: AgendaReloadChangeSummary): string {
	const total = summary.added + summary.removed + summary.updated;
	if (total === 0) return 'Geen wijzigingen';
	const parts: string[] = [];
	if (summary.added > 0) parts.push(`${summary.added} toegevoegd`);
	if (summary.updated > 0) parts.push(`${summary.updated} bijgewerkt`);
	if (summary.removed > 0) parts.push(`${summary.removed} verwijderd`);
	return parts.join(', ');
}
