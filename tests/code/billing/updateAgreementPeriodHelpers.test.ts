import { describe, expect, it } from 'bun:test';
import {
	AGREEMENT_INACTIVE_PERIOD_ERROR,
	activePhaseEndDateFromUnix,
	assertAgreementPeriodUpdateAllowed,
	assertProposedEndDoesNotShortenActivePhase,
	assertStripeLinkedStartDateUnchanged,
	COMMITMENT_END_BEFORE_FLOOR_ERROR,
	INVALID_PERIOD_DATE_RANGE_ERROR,
	isValidPeriodDateRange,
	nextMonthStartUnix,
	resolveActivePhaseEndUnix,
	resolvePeriodUpdateFuturePhases,
	resolveStripePeriodUpdatePlan,
	STRIPE_ACTIVE_PHASE_SHORTEN_ERROR,
	STRIPE_START_DATE_LOCKED_ERROR,
	withResolvedKeptPhaseEndDates,
} from '../../../supabase/functions/_shared/billing/updateAgreementPeriodHelpers';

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
		expect(() => assertProposedEndDoesNotShortenActivePhase('2026-12-31', activeEndUnix)).not.toThrow();
		expect(() => assertProposedEndDoesNotShortenActivePhase('2027-01-01', activeEndUnix)).not.toThrow();
		expect(() => assertProposedEndDoesNotShortenActivePhase('2027-06-08', activeEndUnix)).not.toThrow();
		expect(() => assertProposedEndDoesNotShortenActivePhase('2026-12-30', activeEndUnix)).toThrow(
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
		expect(resolvePeriodUpdateFuturePhases(phases, null, 200)).toEqual({
			alignFromIndex: 2,
			futurePhases: [
				{ startUnix: 200, endUnix: 300 },
				{ startUnix: 300, endUnix: 400 },
			],
		});
	});

	it('requires a complete ordered period range', () => {
		expect(isValidPeriodDateRange('2026-10-24', '2027-06-08')).toBe(true);
		expect(isValidPeriodDateRange('2027-06-08', '2026-10-24')).toBe(false);
		expect(isValidPeriodDateRange('', '2027-06-08')).toBe(false);
	});

	it('rejects invalid ranges, inactive agreements, and ends before the commitment floor', () => {
		expect(() =>
			assertAgreementPeriodUpdateAllowed({
				startDate: '2026-09-01',
				endDate: '2026-08-01',
				isActive: true,
				commitmentEnd: '2027-02-28',
			}),
		).toThrow(INVALID_PERIOD_DATE_RANGE_ERROR);
		expect(() =>
			assertAgreementPeriodUpdateAllowed({
				startDate: '2026-09-01',
				endDate: null,
				isActive: false,
				commitmentEnd: '2027-02-28',
			}),
		).toThrow(AGREEMENT_INACTIVE_PERIOD_ERROR);
		expect(() =>
			assertAgreementPeriodUpdateAllowed({
				startDate: '2026-09-01',
				endDate: '2027-01-15',
				isActive: true,
				commitmentEnd: '2027-02-28',
			}),
		).toThrow(COMMITMENT_END_BEFORE_FLOOR_ERROR);
		expect(() =>
			assertAgreementPeriodUpdateAllowed({
				startDate: '2026-09-01',
				endDate: '2027-02-28',
				isActive: true,
				commitmentEnd: '2027-02-28',
			}),
		).not.toThrow();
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

	it('rejects Stripe period plans that change the locked start date', () => {
		expect(() =>
			resolveStripePeriodUpdatePlan({
				agreementStartDate: '2026-10-24',
				proposedStartDate: '2026-11-01',
				proposedEndDate: '2027-06-08',
				keptPayloads: [],
				schedulePhases: [],
				firstFutureIndex: -1,
				newPhases: [{ startUnix: 1, endUnix: 2 }],
			}),
		).toThrow(STRIPE_START_DATE_LOCKED_ERROR);
	});

	it('cancels an unstarted schedule when catch-up end leaves no phases to write', () => {
		const januaryStart = Date.parse('2027-01-01T00:00:00Z') / 1000;
		const decemberPhase = {
			startUnix: Date.parse('2026-12-01T00:00:00Z') / 1000,
			endUnix: januaryStart,
		};
		expect(
			resolveStripePeriodUpdatePlan({
				agreementStartDate: '2026-10-24',
				proposedStartDate: '2026-10-24',
				proposedEndDate: '2026-12-31',
				keptPayloads: [],
				schedulePhases: [{ start_date: januaryStart, end_date: null }],
				firstFutureIndex: 0,
				newPhases: [decemberPhase],
			}),
		).toEqual({ kind: 'cancel_unstarted_schedule' });
	});

	it('cancels when anchored next-SY schedule has empty newPhases before Sep', () => {
		const nextSyStart = Date.parse('2027-09-01T00:00:00Z') / 1000;
		expect(
			resolveStripePeriodUpdatePlan({
				agreementStartDate: '2027-07-05',
				proposedStartDate: '2027-07-05',
				proposedEndDate: '2027-07-31',
				keptPayloads: [],
				schedulePhases: [{ start_date: nextSyStart, end_date: null }],
				firstFutureIndex: 0,
				newPhases: [],
			}),
		).toEqual({ kind: 'cancel_unstarted_schedule' });
	});

	it('rewrites future phases when the schedule still has months after the kept boundary', () => {
		const decemberStart = Date.parse('2026-12-01T00:00:00Z') / 1000;
		const januaryStart = Date.parse('2027-01-01T00:00:00Z') / 1000;
		const februaryStart = Date.parse('2027-02-01T00:00:00Z') / 1000;
		expect(
			resolveStripePeriodUpdatePlan({
				agreementStartDate: '2026-10-24',
				proposedStartDate: '2026-10-24',
				proposedEndDate: '2027-01-31',
				keptPayloads: [{ start_date: decemberStart, end_date: januaryStart, items: [] }],
				schedulePhases: [
					{ start_date: decemberStart, end_date: januaryStart },
					{ start_date: januaryStart, end_date: februaryStart },
				],
				firstFutureIndex: 1,
				newPhases: [
					{ startUnix: decemberStart, endUnix: januaryStart },
					{ startUnix: januaryStart, endUnix: februaryStart },
				],
			}),
		).toEqual({
			kind: 'rewrite_phases',
			activeEndUnix: januaryStart,
			keptForWrite: [{ start_date: decemberStart, end_date: januaryStart, items: [] }],
			alignFromIndex: 1,
			futurePhases: [{ startUnix: januaryStart, endUnix: februaryStart }],
		});
	});
});
