import { describe, expect, it } from 'bun:test';
import {
	classReadyToActivate,
	isClassOpenForSeating,
	resolveAgreementSeatStartDate,
	scheduledClassOverlapsSlot,
} from '../../../supabase/functions/_shared/classes/scheduledClassOccupancyHelpers';

describe('classReadyToActivate', () => {
	it('keeps a forming class closed for lessons until peak seats reach min', () => {
		expect(classReadyToActivate(1, 2, 'forming')).toBe(false);
	});

	it('activates a forming class when peak seats reach min', () => {
		expect(classReadyToActivate(2, 2, 'forming')).toBe(true);
	});

	it('keeps an already active class active even when seats drop below min', () => {
		expect(classReadyToActivate(0, 4, 'active')).toBe(true);
	});

	it('does not reopen a closed class', () => {
		expect(classReadyToActivate(8, 2, 'closed')).toBe(false);
	});
});

describe('isClassOpenForSeating', () => {
	it('rejects seating on a closed class', () => {
		expect(isClassOpenForSeating('closed')).toBe(false);
	});

	it('allows seating on a forming class', () => {
		expect(isClassOpenForSeating('forming')).toBe(true);
	});
});

describe('resolveAgreementSeatStartDate', () => {
	it('starts today when the class already started', () => {
		expect(resolveAgreementSeatStartDate('2026-10-01', '2026-09-01')).toBe('2026-10-01');
	});

	it('keeps the class start date when the class has not started', () => {
		expect(resolveAgreementSeatStartDate('2026-08-01', '2026-09-01')).toBe('2026-09-01');
	});
});

describe('scheduledClassOverlapsSlot', () => {
	const occupying = {
		id: 'cls-1',
		day_of_week: 2,
		start_time: '19:00:00',
		start_date: '2026-09-01',
		end_date: '2026-12-15',
		duration_minutes: 60,
		class_status: 'forming',
	};

	it('detects an overlapping forming class on the same weekday', () => {
		expect(scheduledClassOverlapsSlot(occupying, '2026-09-08', 19 * 60 + 30, 20 * 60)).toBe(true);
	});

	it('ignores a closed class', () => {
		expect(
			scheduledClassOverlapsSlot({ ...occupying, class_status: 'closed' }, '2026-09-08', 19 * 60, 20 * 60),
		).toBe(false);
	});

	it('ignores a date after the class end date', () => {
		expect(scheduledClassOverlapsSlot(occupying, '2026-12-22', 19 * 60, 20 * 60)).toBe(false);
	});
});
