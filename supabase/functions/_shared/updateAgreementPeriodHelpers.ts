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

/** Catch-up ended before an unstarted schedule — cancel instead of writing `phases: []`. */
type StripePeriodUpdatePlan<T extends PeriodUpdatePhase = PeriodUpdatePhase> =
	| { kind: 'cancel_unstarted_schedule' }
	| {
			kind: 'rewrite_phases';
			activeEndUnix: number | null;
			keptForWrite: Array<Record<string, unknown>>;
			alignFromIndex: number;
			futurePhases: T[];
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

/**
 * Stripe phase `end_date` is exclusive. Last calendar day covered by the phase is the day before.
 */
function lastInclusiveDateFromExclusiveEndUnix(endUnix: number): string {
	return new Date(endUnix * 1000 - 1).toISOString().slice(0, 10);
}

/** UTC unix for the first day of the month after `fromUnix`. */
export function nextMonthStartUnix(fromUnix: number): number {
	const day = new Date(fromUnix * 1000);
	return Math.floor(Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + 1, 1) / 1000);
}

/**
 * End boundary of the currently running schedule phase.
 * Stripe phases created with `duration` (or legacy `iterations`) often omit `end_date` on
 * retrieve — fall back to the next phase start, then to the next calendar month after the active start.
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
 * Stripe `end_date` is exclusive, so ending on the last day of that phase is allowed.
 * No-op when the schedule has not started yet (nothing to protect).
 */
export function assertProposedEndDoesNotShortenActivePhase(
	proposedEndDate: string | null,
	activePhaseEndUnix: number | null | undefined,
): void {
	if (proposedEndDate == null || activePhaseEndUnix == null) return;
	const lastInclusive = lastInclusiveDateFromExclusiveEndUnix(activePhaseEndUnix);
	if (proposedEndDate < lastInclusive) {
		throw new Error(STRIPE_ACTIVE_PHASE_SHORTEN_ERROR);
	}
}

/**
 * Future slice of recomputed phases after the kept (past + active) boundary.
 * Always selects by `startUnix`. When nothing is kept yet (catch-up / not started),
 * `scheduleAnchorStartUnix` (first schedule phase start) prevents re-adding months
 * that were already billed outside the schedule.
 */
export function resolvePeriodUpdateFuturePhases<T extends PeriodUpdatePhase>(
	newPhases: ReadonlyArray<T>,
	lastKeptEndUnix: number | null | undefined,
	scheduleAnchorStartUnix?: number | null,
): { alignFromIndex: number; futurePhases: T[] } {
	const fromUnix = lastKeptEndUnix ?? scheduleAnchorStartUnix ?? null;
	if (fromUnix == null) {
		return { alignFromIndex: 0, futurePhases: newPhases.slice() as T[] };
	}

	const appendFrom = newPhases.findIndex((phase) => phase.startUnix >= fromUnix);
	if (appendFrom === -1) {
		return { alignFromIndex: newPhases.length, futurePhases: [] };
	}

	return {
		alignFromIndex: appendFrom,
		futurePhases: newPhases.slice(appendFrom) as T[],
	};
}

export function isValidPeriodDateRange(startDate: string, endDate: string | null): boolean {
	if (!startDate) return false;
	if (endDate === null || endDate === '') return true;
	return endDate >= startDate;
}

export const INVALID_PERIOD_DATE_RANGE_ERROR = 'Ongeldige periode: einddatum moet op of na de startdatum liggen.';

export const AGREEMENT_INACTIVE_PERIOD_ERROR = 'Lesovereenkomst is niet actief';

export const COMMITMENT_END_BEFORE_FLOOR_ERROR =
	'Einddatum mag niet vóór het einde van de minimale verbintenis liggen.';

/** Shared period-update guards (date range, active row, commitment floor). */
export function assertAgreementPeriodUpdateAllowed(input: {
	startDate: string;
	endDate: string | null;
	isActive: boolean;
	commitmentEnd: string | null | undefined;
}): void {
	if (!isValidPeriodDateRange(input.startDate, input.endDate)) {
		throw new Error(INVALID_PERIOD_DATE_RANGE_ERROR);
	}
	if (!input.isActive) {
		throw new Error(AGREEMENT_INACTIVE_PERIOD_ERROR);
	}
	if (input.endDate && input.commitmentEnd && input.endDate < input.commitmentEnd) {
		throw new Error(COMMITMENT_END_BEFORE_FLOOR_ERROR);
	}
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

/**
 * Active-phase end, kept payloads with resolved end boundaries, and the future
 * phase slice aligned to that boundary.
 */
export function planFutureScheduleRewrite<T extends PeriodUpdatePhase>(input: {
	keptPayloads: ReadonlyArray<Record<string, unknown>>;
	schedulePhases: ReadonlyArray<SchedulePhaseTiming>;
	firstFutureIndex: number;
	newPhases: ReadonlyArray<T>;
}): {
	activeEndUnix: number | null;
	keptForWrite: Array<Record<string, unknown>>;
	alignFromIndex: number;
	futurePhases: T[];
} {
	const activeEndUnix = resolveActivePhaseEndUnix({
		keptPayloads: input.keptPayloads,
		schedulePhases: input.schedulePhases,
		firstFutureIndex: input.firstFutureIndex,
	});
	const scheduleAnchorStartUnix =
		input.firstFutureIndex !== -1 ? (input.schedulePhases[input.firstFutureIndex]?.start_date ?? null) : null;
	const { alignFromIndex, futurePhases } = resolvePeriodUpdateFuturePhases(
		input.newPhases,
		activeEndUnix,
		scheduleAnchorStartUnix,
	);
	return {
		activeEndUnix,
		keptForWrite: withResolvedKeptPhaseEndDates(input.keptPayloads, input.schedulePhases),
		alignFromIndex,
		futurePhases,
	};
}

/**
 * Validates period constraints against the live Stripe schedule and chooses
 * rewrite vs cancel when nothing would remain to write (`phases: []` is invalid).
 */
export function resolveStripePeriodUpdatePlan<T extends PeriodUpdatePhase>(input: {
	agreementStartDate: string;
	proposedStartDate: string;
	proposedEndDate: string | null;
	keptPayloads: ReadonlyArray<Record<string, unknown>>;
	schedulePhases: ReadonlyArray<SchedulePhaseTiming>;
	firstFutureIndex: number;
	newPhases: ReadonlyArray<T>;
}): StripePeriodUpdatePlan<T> {
	assertStripeLinkedStartDateUnchanged(input.agreementStartDate, input.proposedStartDate);
	const planned = planFutureScheduleRewrite({
		keptPayloads: input.keptPayloads,
		schedulePhases: input.schedulePhases,
		firstFutureIndex: input.firstFutureIndex,
		newPhases: input.newPhases,
	});
	assertProposedEndDoesNotShortenActivePhase(input.proposedEndDate, planned.activeEndUnix);
	if (planned.keptForWrite.length === 0 && planned.futurePhases.length === 0) {
		return { kind: 'cancel_unstarted_schedule' };
	}
	return { kind: 'rewrite_phases', ...planned };
}
