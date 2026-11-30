import { describe, expect, it } from 'bun:test';
import { trialLessonDurationMinutes } from '../../../src/lib/agenda/syncTrialLessonScheduleHelpers';

describe('trialLessonDurationMinutes', () => {
	it('returns the minute difference between start and end', () => {
		expect(trialLessonDurationMinutes('14:00:00', '14:30:00')).toBe(30);
		expect(trialLessonDurationMinutes('09:00', '10:00')).toBe(60);
	});

	it('defaults to 30 minutes when either time is invalid', () => {
		expect(trialLessonDurationMinutes('nope', '14:30:00')).toBe(30);
		expect(trialLessonDurationMinutes('14:00:00', 'nope')).toBe(30);
	});

	it('clamps zero-length or inverted ranges to at least 1 minute', () => {
		expect(trialLessonDurationMinutes('14:00:00', '14:00:00')).toBe(1);
		expect(trialLessonDurationMinutes('15:00:00', '14:00:00')).toBe(1);
	});
});
