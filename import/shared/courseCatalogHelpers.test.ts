import { describe, expect, it } from 'bun:test';
import {
	getLessonFormKnobs,
	parseCourseCatalog,
	resolveCourseCatalog,
	resolveLessonFormMaxParticipants,
} from './courseCatalogHelpers';

describe('parseCourseCatalog', () => {
	it('accepts a Band cohort with class ages', () => {
		expect(
			parseCourseCatalog({
				'Spelen in een Band 8-11 jaar': {
					lessonType: 'Band',
					lessonForm: 'Bandcoaching',
					classMinAge: 8,
					classMaxAge: 11,
				},
			}),
		).toEqual({
			ok: true,
			value: {
				'Spelen in een Band 8-11 jaar': {
					lessonType: 'Band',
					lessonForm: 'Bandcoaching',
					classMinAge: 8,
					classMaxAge: 11,
				},
			},
		});
	});

	it('rejects an unknown subject', () => {
		expect(
			parseCourseCatalog({
				Gitaarles: { lessonType: 'Gitaarles', lessonForm: 'Privé' },
			}).ok,
		).toBe(false);
	});

	it('rejects a lessonForm that is not a known school-wide form', () => {
		expect(
			parseCourseCatalog({
				Gitaarles: { lessonType: 'Gitaar', lessonForm: 'NotAForm' },
			}).ok,
		).toBe(false);
	});

	it('rejects classMinAge above classMaxAge', () => {
		expect(
			parseCourseCatalog({
				Band: {
					lessonType: 'Band',
					lessonForm: 'Bandcoaching',
					classMinAge: 14,
					classMaxAge: 11,
				},
			}).ok,
		).toBe(false);
	});
});

describe('resolveCourseCatalog', () => {
	const catalog = {
		Gitaar: { lessonType: 'Gitaar', lessonForm: 'Privé', classMinAge: null, classMaxAge: null },
		'Gitaar DUO': { lessonType: 'Gitaar', lessonForm: 'Duo', classMinAge: null, classMaxAge: null },
	};

	it('maps a season alias onto the catalog lesson form', () => {
		expect(
			resolveCourseCatalog({
				courseName: '10 Gitaar DUO',
				useLessonTypeAliases: true,
				sourceToCanonical: new Map([['10 Gitaar DUO', 'Gitaar DUO']]),
				courseCatalog: catalog,
			}),
		).toEqual({
			ok: true,
			canonical: 'Gitaar DUO',
			entry: catalog['Gitaar DUO'],
		});
	});

	it('fails when the alias canonical is missing from courseCatalog', () => {
		expect(
			resolveCourseCatalog({
				courseName: '09 Gitaar',
				useLessonTypeAliases: true,
				sourceToCanonical: new Map([['09 Gitaar', 'Gitaar']]),
				courseCatalog: { 'Gitaar DUO': catalog['Gitaar DUO'] },
			}).ok,
		).toBe(false);
	});
});

describe('getLessonFormKnobs', () => {
	it('derives Bandcoaching policies from subscription recurring knobs', () => {
		expect(getLessonFormKnobs('Bandcoaching')).toEqual({
			paymentMode: 'subscription',
			minParticipants: 1,
			defaultMaxParticipants: 10,
			eventMode: 'recurring',
			seriesLessonCount: null,
			emptyClassPolicy: 'close',
			signupPolicy: 'staff_assigned',
			minAge: null,
			maxAge: null,
		});
	});
});

describe('resolveLessonFormMaxParticipants', () => {
	it('uses Mongo maxparticipants when it is at least 1', () => {
		const knobs = getLessonFormKnobs('DJ School 8–12');
		expect(knobs).not.toBeNull();
		expect(resolveLessonFormMaxParticipants(8, knobs as NonNullable<typeof knobs>)).toBe(8);
		expect(resolveLessonFormMaxParticipants(null, knobs as NonNullable<typeof knobs>)).toBe(10);
	});
});
