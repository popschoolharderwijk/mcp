import { describe, expect, it } from 'bun:test';
import {
	resolveTrialLessonStoredEnd,
	trialLessonDurationMinutes,
} from '../../../src/lib/agenda/syncTrialLessonScheduleHelpers';

describe('trialLessonDurationMinutes', () => {
	it('defaults to 30 minutes when either time is invalid', () => {
		expect(trialLessonDurationMinutes('nope', '14:30:00')).toBe(30);
		expect(trialLessonDurationMinutes('14:00:00', 'nope')).toBe(30);
	});

	it('clamps zero-length or inverted ranges to at least 1 minute', () => {
		expect(trialLessonDurationMinutes('14:00:00', '14:00:00')).toBe(1);
		expect(trialLessonDurationMinutes('15:00:00', '14:00:00')).toBe(1);
	});
});

describe('resolveTrialLessonStoredEnd', () => {
	it('anchors visible duration onto the stored start when the slot was moved', () => {
		expect(resolveTrialLessonStoredEnd('2026-09-01', '10:00:00', '14:00:00', '14:45:00')).toEqual({
			end_date: '2026-09-01',
			end_time: '10:45:00',
		});
	});

	it('keeps a null end time when the visible end is missing', () => {
		expect(resolveTrialLessonStoredEnd('2026-09-01', '10:00:00', '14:00:00', null)).toEqual({
			end_date: '2026-09-01',
			end_time: null,
		});
	});
});
