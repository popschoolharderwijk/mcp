import { describe, expect, it } from 'bun:test';
import {
	mapLessonTypeOptionsToForm,
	mapLessonTypeRowToForm,
	resolveLessonTypeLoadFailure,
	shouldSkipLessonTypeLoad,
} from '../../../src/lib/lesson-types/lessonTypeLoaderHelpers';
import type { LessonFormOptionRow, LessonTypeRow } from '../../../src/types/lesson-agreements';

const lessonType: LessonTypeRow = {
	id: 'lt-1',
	name: 'Piano',
	description: 'Klassiek piano',
	icon: 'piano',
	color: '#112233',
	cost_center: 'KP-1',
	is_active: true,
	created_at: '2026-01-01T00:00:00Z',
	updated_at: '2026-01-01T00:00:00Z',
	created_by: null,
	updated_by: null,
};

const option: LessonFormOptionRow = {
	id: 'opt-1',
	lesson_form_id: 'off-1',
	duration_minutes: 45,
	frequency: 'weekly',
	price_youth_cents: 2000,
	price_adult_cents: 2500,
	created_at: '2026-01-01T00:00:00Z',
	updated_at: '2026-01-01T00:00:00Z',
	created_by: null,
	updated_by: null,
};

describe('shouldSkipLessonTypeLoad', () => {
	it('skips load for new lesson types', () => {
		expect(shouldSkipLessonTypeLoad('new')).toBe(true);
		expect(shouldSkipLessonTypeLoad(undefined)).toBe(true);
	});

	it('loads existing lesson type ids', () => {
		expect(shouldSkipLessonTypeLoad('lt-1')).toBe(false);
	});
});

describe('mapLessonTypeRowToForm', () => {
	it('maps null description and cost center to empty strings', () => {
		expect(
			mapLessonTypeRowToForm({
				...lessonType,
				description: null,
				cost_center: null,
			}),
		).toEqual({
			name: 'Piano',
			description: '',
			icon: 'piano',
			color: '#112233',
			cost_center: '',
			is_active: true,
		});
	});
});

describe('mapLessonTypeOptionsToForm', () => {
	it('maps option rows to form rows with price inputs', () => {
		expect(mapLessonTypeOptionsToForm([option])).toEqual([
			{
				id: 'opt-1',
				duration_minutes: '45',
				frequency: 'weekly',
				price_youth: '20.00',
				price_adult: '25.00',
			},
		]);
	});
});

describe('resolveLessonTypeLoadFailure', () => {
	it('returns true when type data is missing', () => {
		expect(resolveLessonTypeLoadFailure(null, null)).toBe(true);
	});

	it('returns false when type data loaded successfully', () => {
		expect(resolveLessonTypeLoadFailure(null, lessonType)).toBe(false);
	});
});
