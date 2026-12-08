/** Pure helpers for agreement period updates with an optional Stripe schedule. */

export const STRIPE_START_DATE_LOCKED_ERROR =
	'Startdatum kan niet worden gewijzigd zolang er een Stripe-abonnement gekoppeld is.';

export const STRIPE_ACTIVE_PHASE_SHORTEN_ERROR = 'De lopende Stripe-factureringsperiode kan niet worden ingekort.';

type PeriodUpdatePhase = {
	startUnix: number;
	endUnix: number;
};

type SchedulePhaseTiming = {
	start_date?: number | null;
	end_date?: number | null;
};

export function hasStripeScheduleId(stripeScheduleId: string | null | undefined): boolean {
	return Boolean(stripeScheduleId);
}

export function assertStripeLinkedStartDateUnchanged(currentStartDate: string, proposedStartDate: string): void {
	if (currentStartDate !== proposedStartDate) {
		throw new Error(STRIPE_START_DATE_LOCKED_ERROR);
	}
}

export function activePhaseEndDateFromUnix(endUnix: number | null | undefined): string | null {
	if (endUnix == null) return null;
	return new Date(endUnix * 1000).toISOString().slice(0, 10);
}

/** UTC unix for the first day of the month after `fromUnix`. */
export function nextMonthStartUnix(fromUnix: number): number {
	const day = new Date(fromUnix * 1000);
	return Math.floor(Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + 1, 1) / 1000);
}

/**
 * End boundary of the currently running schedule phase.
 * Stripe phases created with `iterations` often omit `end_date` on retrieve — fall back to
 * the next phase start, then to the next calendar month after the active start.
 * Returns null when no phase has started yet (entire schedule still future).
 */
export function resolveActivePhaseEndUnix(input: {
	keptPayloads: ReadonlyArray<SchedulePhaseTiming>;
	schedulePhases: ReadonlyArray<SchedulePhaseTiming>;
	firstFutureIndex: number;
}): number | null {
	const active = input.keptPayloads[input.keptPayloads.length - 1];
	if (!active) return null;

	if (active.end_date != null) return active.end_date;

	if (input.firstFutureIndex !== -1) {
		const nextStart = input.schedulePhases[input.firstFutureIndex]?.start_date;
		if (nextStart != null) return nextStart;
	}

	if (active.start_date != null) return nextMonthStartUnix(active.start_date);
	return null;
}

/**
 * Fail when the proposed agreement end would cut into the currently active Stripe phase.
 * No-op when the schedule has not started yet (nothing to protect).
 */
export function assertProposedEndDoesNotShortenActivePhase(
	proposedEndDate: string,
	activePhaseEndUnix: number | null | undefined,
): void {
	if (activePhaseEndUnix == null) return;
	const activeEndDate = activePhaseEndDateFromUnix(activePhaseEndUnix);
	if (!activeEndDate) return;
	if (proposedEndDate < activeEndDate) {
		throw new Error(STRIPE_ACTIVE_PHASE_SHORTEN_ERROR);
	}
}

/**
 * Future slice of recomputed phases after the kept (past + active) boundary.
 * Always selects by `startUnix` — never by Stripe schedule index — so catch-up
 * schedules (fewer/earlier phases) cannot prepend months before the kept active phase.
 * When nothing is kept yet (`lastKeptEndUnix` null), replace the full recomputed list.
 */
export function resolvePeriodUpdateFuturePhases<T extends PeriodUpdatePhase>(
	newPhases: ReadonlyArray<T>,
	lastKeptEndUnix: number | null | undefined,
): { alignFromIndex: number; futurePhases: T[] } {
	if (lastKeptEndUnix == null) {
		return { alignFromIndex: 0, futurePhases: newPhases.slice() as T[] };
	}

	const appendFrom = newPhases.findIndex((phase) => phase.startUnix >= lastKeptEndUnix);
	if (appendFrom === -1) {
		return { alignFromIndex: newPhases.length, futurePhases: [] };
	}

	return {
		alignFromIndex: appendFrom,
		futurePhases: newPhases.slice(appendFrom) as T[],
	};
}

export function isValidPeriodDateRange(startDate: string, endDate: string): boolean {
	if (!startDate || !endDate) return false;
	return endDate >= startDate;
}

/**
 * Stripe rejects schedule updates that omit phase end boundaries. Fill missing
 * `end_date` from the next phase start (or next calendar month after the phase start).
 */
export function withResolvedKeptPhaseEndDates(
	keptPayloads: ReadonlyArray<Record<string, unknown>>,
	schedulePhases: ReadonlyArray<SchedulePhaseTiming>,
): Array<Record<string, unknown>> {
	return keptPayloads.map((payload, index) => {
		if (payload.end_date != null) return { ...payload };

		const nextStart = schedulePhases[index + 1]?.start_date;
		if (nextStart != null) return { ...payload, end_date: nextStart };

		const startUnix = typeof payload.start_date === 'number' ? payload.start_date : null;
		if (startUnix == null) return { ...payload };
		return { ...payload, end_date: nextMonthStartUnix(startUnix) };
	});
}
