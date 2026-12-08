import { describe, expect, it } from 'bun:test';
import {
	activePhaseEndDateFromUnix,
	assertProposedEndDoesNotShortenActivePhase,
	assertStripeLinkedStartDateUnchanged,
	isValidPeriodDateRange,
	nextMonthStartUnix,
	resolveActivePhaseEndUnix,
	resolvePeriodUpdateFuturePhases,
	STRIPE_ACTIVE_PHASE_SHORTEN_ERROR,
	STRIPE_START_DATE_LOCKED_ERROR,
	withResolvedKeptPhaseEndDates,
} from '../../../supabase/functions/_shared/updateAgreementPeriodHelpers';

describe('updateAgreementPeriodHelpers', () => {
	it('rejects start-date changes when Stripe is linked', () => {
		expect(() => assertStripeLinkedStartDateUnchanged('2026-10-24', '2026-10-24')).not.toThrow();
		expect(() => assertStripeLinkedStartDateUnchanged('2026-10-24', '2026-11-01')).toThrow(
			STRIPE_START_DATE_LOCKED_ERROR,
		);
	});

	it('rejects shortening into the active Stripe phase only when a phase is running', () => {
		const activeEndUnix = Date.parse('2027-01-01T00:00:00Z') / 1000;
		expect(activePhaseEndDateFromUnix(activeEndUnix)).toBe('2027-01-01');
		expect(() => assertProposedEndDoesNotShortenActivePhase('2027-01-01', activeEndUnix)).not.toThrow();
		expect(() => assertProposedEndDoesNotShortenActivePhase('2027-06-08', activeEndUnix)).not.toThrow();
		expect(() => assertProposedEndDoesNotShortenActivePhase('2026-12-15', activeEndUnix)).toThrow(
			STRIPE_ACTIVE_PHASE_SHORTEN_ERROR,
		);
		expect(() => assertProposedEndDoesNotShortenActivePhase('2027-06-08', null)).not.toThrow();
	});

	it('resolves active phase end from end_date, next phase start, or next month', () => {
		expect(
			resolveActivePhaseEndUnix({
				keptPayloads: [],
				schedulePhases: [{ start_date: 100 }],
				firstFutureIndex: 0,
			}),
		).toBeNull();

		expect(
			resolveActivePhaseEndUnix({
				keptPayloads: [{ start_date: 100, end_date: 200 }],
				schedulePhases: [{ start_date: 100, end_date: 200 }, { start_date: 200 }],
				firstFutureIndex: 1,
			}),
		).toBe(200);

		expect(
			resolveActivePhaseEndUnix({
				keptPayloads: [{ start_date: 100, end_date: null }],
				schedulePhases: [{ start_date: 100, end_date: null }, { start_date: 250 }],
				firstFutureIndex: 1,
			}),
		).toBe(250);

		const decemberStart = Date.parse('2026-12-01T00:00:00Z') / 1000;
		expect(
			resolveActivePhaseEndUnix({
				keptPayloads: [{ start_date: decemberStart, end_date: null }],
				schedulePhases: [{ start_date: decemberStart, end_date: null }],
				firstFutureIndex: -1,
			}),
		).toBe(nextMonthStartUnix(decemberStart));
		expect(activePhaseEndDateFromUnix(nextMonthStartUnix(decemberStart))).toBe('2027-01-01');
	});

	it('slices future phases by kept end time, not by Stripe schedule index', () => {
		const phases = [
			{ startUnix: 50, endUnix: 100 },
			{ startUnix: 100, endUnix: 200 },
			{ startUnix: 200, endUnix: 300 },
			{ startUnix: 300, endUnix: 400 },
		];
		expect(resolvePeriodUpdateFuturePhases(phases, 200)).toEqual({
			alignFromIndex: 2,
			futurePhases: [
				{ startUnix: 200, endUnix: 300 },
				{ startUnix: 300, endUnix: 400 },
			],
		});
		expect(resolvePeriodUpdateFuturePhases(phases, 500)).toEqual({
			alignFromIndex: 4,
			futurePhases: [],
		});
		expect(resolvePeriodUpdateFuturePhases(phases, null)).toEqual({
			alignFromIndex: 0,
			futurePhases: phases,
		});
	});

	it('requires a complete ordered period range', () => {
		expect(isValidPeriodDateRange('2026-10-24', '2027-06-08')).toBe(true);
		expect(isValidPeriodDateRange('2027-06-08', '2026-10-24')).toBe(false);
		expect(isValidPeriodDateRange('', '2027-06-08')).toBe(false);
	});

	it('fills missing kept phase end_date from the next phase or next month', () => {
		const decemberStart = Date.parse('2026-12-01T00:00:00Z') / 1000;
		const januaryStart = Date.parse('2027-01-01T00:00:00Z') / 1000;
		expect(
			withResolvedKeptPhaseEndDates(
				[{ start_date: decemberStart, end_date: null, items: [] }],
				[
					{ start_date: decemberStart, end_date: null },
					{ start_date: januaryStart, end_date: null },
				],
			),
		).toEqual([{ start_date: decemberStart, end_date: januaryStart, items: [] }]);
		expect(
			withResolvedKeptPhaseEndDates(
				[{ start_date: decemberStart, end_date: null, items: [] }],
				[{ start_date: decemberStart, end_date: null }],
			),
		).toEqual([{ start_date: decemberStart, end_date: januaryStart, items: [] }]);
	});
});
