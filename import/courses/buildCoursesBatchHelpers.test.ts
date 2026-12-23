import { beforeEach, describe, expect, it } from 'bun:test';
import { createEmptyIdMap, getMappedId } from '../shared/idMapHelpers';
import { resetImportRuntimeSettings, setImportSettings } from '../shared/importRuntimeSettingsHelpers';
import { DEFAULT_IMPORT_SETTINGS } from '../shared/importSettingsHelpers';
import { buildCoursesBatch } from './buildCoursesBatchHelpers';
import { setCourseScheduleFrequencyMap } from './mapCourseHelpers';

beforeEach(() => {
	resetImportRuntimeSettings();
	setCourseScheduleFrequencyMap(new Map());
});

describe('buildCoursesBatch', () => {
	it('maps aliased courses onto one subject and one lesson form', () => {
		setImportSettings({
			...DEFAULT_IMPORT_SETTINGS,
			useLessonTypeAliases: true,
			lessonTypeAliases: {
				Muziekclub: ['15 Muziekclub September 2025', '16 Muziekclub November 2025'],
			},
			courseCatalog: {
				Muziekclub: {
					lessonType: 'Muziekclub',
					lessonForm: 'De Muziekclub',
					classMinAge: null,
					classMaxAge: null,
				},
			},
		});

		let nextId = 0;
		const batch = buildCoursesBatch(
			[
				{ _id: { $oid: 'course-a' }, name: '15 Muziekclub September 2025', maxparticipants: 8 },
				{ _id: { $oid: 'course-b' }, name: '16 Muziekclub November 2025', maxparticipants: 8 },
			],
			createEmptyIdMap(),
			() => `id-${nextId++}`,
		);

		expect(batch.report.failed).toBe(0);
		expect(batch.sqlRows).toHaveLength(1);
		expect(batch.sqlRows[0]?.lessonFormName).toBe('De Muziekclub');
		expect(batch.sqlRows[0]?.maxParticipants).toBe(8);
		expect(batch.sqlRows[0]?.subjectLinks.map((link) => link.lessonTypeName)).toEqual(['Muziekclub']);
		expect(getMappedId(batch.idMap, 'lesson_type', 'course-a')).toBe(
			getMappedId(batch.idMap, 'lesson_type', 'course-b'),
		);
		expect(getMappedId(batch.idMap, 'lesson_form', 'course-a')).toBe(
			getMappedId(batch.idMap, 'lesson_form', 'course-b'),
		);
	});

	it('shares one school-wide form across subjects and keeps subject links', () => {
		setImportSettings({
			...DEFAULT_IMPORT_SETTINGS,
			useLessonTypeAliases: true,
			lessonTypeAliases: {
				Gitaar: ['09 Gitaar'],
				Drums: ['07 Drums'],
			},
			courseCatalog: {
				Gitaar: { lessonType: 'Gitaar', lessonForm: 'Privé', classMinAge: null, classMaxAge: null },
				Drums: { lessonType: 'Drums', lessonForm: 'Privé', classMinAge: null, classMaxAge: null },
			},
		});

		let nextId = 0;
		const batch = buildCoursesBatch(
			[
				{ _id: { $oid: 'course-g' }, name: '09 Gitaar', maxparticipants: 1 },
				{ _id: { $oid: 'course-d' }, name: '07 Drums', maxparticipants: 1 },
			],
			createEmptyIdMap(),
			() => `id-${nextId++}`,
		);

		expect(batch.report.failed).toBe(0);
		expect(batch.sqlRows).toHaveLength(1);
		expect(batch.sqlRows[0]?.lessonFormName).toBe('Privé');
		expect(batch.sqlRows[0]?.subjectLinks.map((link) => link.lessonTypeName).sort()).toEqual(['Drums', 'Gitaar']);
		expect(getMappedId(batch.idMap, 'lesson_type', 'course-g')).not.toBe(
			getMappedId(batch.idMap, 'lesson_type', 'course-d'),
		);
		expect(getMappedId(batch.idMap, 'lesson_form', 'course-g')).toBe(
			getMappedId(batch.idMap, 'lesson_form', 'course-d'),
		);
	});

	it('keeps Gitaar 1-op-1 and Gitaar DUO as separate lesson forms of one subject', () => {
		setImportSettings({
			...DEFAULT_IMPORT_SETTINGS,
			useLessonTypeAliases: true,
			lessonTypeAliases: {
				Gitaar: ['09 Gitaar'],
				'Gitaar DUO': ['10 Gitaar DUO'],
			},
			courseCatalog: {
				Gitaar: { lessonType: 'Gitaar', lessonForm: 'Privé', classMinAge: null, classMaxAge: null },
				'Gitaar DUO': { lessonType: 'Gitaar', lessonForm: 'Duo', classMinAge: null, classMaxAge: null },
			},
		});

		let nextId = 0;
		const batch = buildCoursesBatch(
			[
				{ _id: { $oid: 'course-g' }, name: '09 Gitaar', maxparticipants: 1 },
				{ _id: { $oid: 'course-d' }, name: '10 Gitaar DUO', maxparticipants: 2 },
			],
			createEmptyIdMap(),
			() => `id-${nextId++}`,
		);

		expect(batch.report.failed).toBe(0);
		expect(batch.sqlRows).toHaveLength(2);
		expect(batch.sqlRows.map((row) => row.lessonFormName).sort()).toEqual(['Duo', 'Privé']);
		expect(getMappedId(batch.idMap, 'lesson_type', 'course-g')).toBe(
			getMappedId(batch.idMap, 'lesson_type', 'course-d'),
		);
		expect(getMappedId(batch.idMap, 'lesson_form', 'course-g')).not.toBe(
			getMappedId(batch.idMap, 'lesson_form', 'course-d'),
		);
	});

	it('fails when a course name is missing from lessonTypeAliases', () => {
		setImportSettings({
			...DEFAULT_IMPORT_SETTINGS,
			useLessonTypeAliases: true,
			lessonTypeAliases: { Muziekclub: ['15 Muziekclub September 2025'] },
			courseCatalog: {
				Muziekclub: {
					lessonType: 'Muziekclub',
					lessonForm: 'De Muziekclub',
					classMinAge: null,
					classMaxAge: null,
				},
			},
		});

		const batch = buildCoursesBatch(
			[{ _id: { $oid: 'course-x' }, name: '09 Gitaar', maxparticipants: 1 }],
			createEmptyIdMap(),
		);

		expect(batch.sqlRows).toHaveLength(0);
		expect(batch.report.failed).toBe(1);
		expect(batch.report.failures[0]?.reason).toContain('09 Gitaar');
		expect(batch.report.failures[0]?.reason).toContain('lessonTypeAliases');
	});
});
