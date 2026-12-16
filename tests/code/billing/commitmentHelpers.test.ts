import { describe, expect, it } from 'bun:test';
import {
	computeCancellationEffectiveDate,
	computeCommitmentEnd,
} from '../../../supabase/functions/_shared/billing/commitmentHelpers';
import { APP_SETTINGS } from '../../rls/seed-data-constants';

const schoolYear = APP_SETTINGS.SCHOOL_YEAR;

describe('computeCommitmentEnd', () => {
	it('rounds 1 September + 6 months to end of February', () => {
		expect(computeCommitmentEnd('2026-09-01', 6)).toBe('2027-02-28');
	});

	it('rounds 15 October + 6 months to end of April', () => {
		expect(computeCommitmentEnd('2026-10-15', 6)).toBe('2027-04-30');
	});

	it('rounds 31 August + 6 months to end of February', () => {
		expect(computeCommitmentEnd('2026-08-31', 6)).toBe('2027-02-28');
	});
});

describe('computeCancellationEffectiveDate', () => {
	it('stops on commitment_end while notice still falls inside the first term', () => {
		expect(
			computeCancellationEffectiveDate({
				today: '2026-11-01',
				commitmentEnd: '2027-02-28',
				noticeDays: 30,
				schoolYear,
			}),
		).toBe('2027-02-28');
	});

	it('uses current school-year end after the commitment floor', () => {
		expect(
			computeCancellationEffectiveDate({
				today: '2027-03-15',
				commitmentEnd: '2027-02-28',
				noticeDays: 30,
				schoolYear,
			}),
		).toBe('2027-07-31');
	});

	it('rolls to the next school-year end when notice is too late for this year', () => {
		expect(
			computeCancellationEffectiveDate({
				today: '2027-07-15',
				commitmentEnd: '2027-02-28',
				noticeDays: 30,
				schoolYear,
			}),
		).toBe('2028-07-31');
	});

	it('keeps an existing end that is earlier than the school-year stop but still on or after commitment', () => {
		expect(
			computeCancellationEffectiveDate({
				today: '2027-03-15',
				commitmentEnd: '2027-02-28',
				noticeDays: 30,
				schoolYear,
				existingEndDate: '2027-05-31',
			}),
		).toBe('2027-05-31');
	});
});
