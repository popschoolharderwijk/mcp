import { describe, expect, it } from 'bun:test';
import {
	getOfferingKnobs,
	parseCourseCatalog,
	resolveCourseCatalog,
	resolveOfferingMaxParticipants,
} from './courseCatalogHelpers';

describe('parseCourseCatalog', () => {
	it('accepts a Band cohort with class ages', () => {
		expect(
			parseCourseCatalog({
				'Spelen in een Band 8-11 jaar': {
					lessonType: 'Band',
					offering: 'Spelen in een band',
					classMinAge: 8,
					classMaxAge: 11,
				},
			}),
		).toEqual({
			ok: true,
			value: {
				'Spelen in een Band 8-11 jaar': {
					lessonType: 'Band',
					offering: 'Spelen in een band',
					classMinAge: 8,
					classMaxAge: 11,
				},
			},
		});
	});

	it('rejects an unknown subject', () => {
		expect(
			parseCourseCatalog({
				Gitaarles: { lessonType: 'Gitaarles', offering: '1-op-1' },
			}).ok,
		).toBe(false);
	});

	it('rejects an offering that is not defined for the subject', () => {
		expect(
			parseCourseCatalog({
				Gitaarles: { lessonType: 'Gitaar', offering: 'Spelen in een band' },
			}).ok,
		).toBe(false);
	});

	it('rejects classMinAge above classMaxAge', () => {
		expect(
			parseCourseCatalog({
				Band: {
					lessonType: 'Band',
					offering: 'Spelen in een band',
					classMinAge: 14,
					classMaxAge: 11,
				},
			}).ok,
		).toBe(false);
	});
});

describe('resolveCourseCatalog', () => {
	const catalog = {
		Gitaar: { lessonType: 'Gitaar', offering: '1-op-1', classMinAge: null, classMaxAge: null },
		'Gitaar DUO': { lessonType: 'Gitaar', offering: 'Duo', classMinAge: null, classMaxAge: null },
	};

	it('maps a season alias onto the catalog offering', () => {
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

describe('resolveOfferingMaxParticipants', () => {
	it('uses Mongo maxparticipants when it is at least 1', () => {
		const knobs = getOfferingKnobs('DJ', 'DJ School 8–12');
		expect(knobs).not.toBeNull();
		expect(resolveOfferingMaxParticipants(8, knobs as NonNullable<typeof knobs>)).toBe(8);
		expect(resolveOfferingMaxParticipants(null, knobs as NonNullable<typeof knobs>)).toBe(10);
	});
});
