import { describe, expect, it } from 'bun:test';
import { mapConfirmSelectedLessonTypeValues } from '../../../src/lib/agreements/confirmStepSummaryRowsHelpers';

describe('mapConfirmSelectedLessonTypeValues', () => {
	it('maps lesson type fields for confirm rows', () => {
		expect(
			mapConfirmSelectedLessonTypeValues(
				{
					id: 'lt-1',
					name: 'Piano',
					icon: null,
					color: null,
					frequency: 'weekly',
					duration_minutes: 45,
					price_youth_cents: 2000,
					price_adult_cents: 2500,
				},
				{ dateOfBirth: '2015-01-01', onDate: '2026-09-01', ageThresholdYears: 21 },
			),
		).toEqual({
			lessonTypeName: 'Piano',
			lessonFormName: undefined,
			frequency: 'weekly',
			durationMinutes: 45,
			pricePerLesson: 20,
			priceYouthCents: 2000,
			priceAdultCents: 2500,
		});
	});

	it('returns undefined fields when lesson type is missing', () => {
		expect(mapConfirmSelectedLessonTypeValues(undefined)).toEqual({
			lessonTypeName: undefined,
			lessonFormName: undefined,
			frequency: undefined,
			durationMinutes: undefined,
			pricePerLesson: undefined,
			priceYouthCents: undefined,
			priceAdultCents: undefined,
		});
	});
});
