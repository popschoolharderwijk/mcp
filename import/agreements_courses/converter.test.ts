import { beforeEach, describe, expect, it } from 'bun:test';
import { lessonFormOptionMapKey } from '../shared/courseCatalogHelpers';
import type { MongoIdMap } from '../shared/idMapHelpers';
import { createEmptyIdMap, setMappedId } from '../shared/idMapHelpers';
import { emptyImportExtraDocs } from '../shared/importExtraDocsHelpers';
import { resetImportRuntimeSettings, setImportSettings } from '../shared/importRuntimeSettingsHelpers';
import { DEFAULT_IMPORT_SETTINGS } from '../shared/importSettingsHelpers';
import { agreementsCoursesConverter } from './converter';

beforeEach(() => {
	resetImportRuntimeSettings();
	setImportSettings({
		...DEFAULT_IMPORT_SETTINGS,
		courseCatalog: {
			Piano: { lessonType: 'Toetsen', lessonForm: 'Privé', classMinAge: null, classMaxAge: null },
			Bandles: { lessonType: 'Band', lessonForm: 'Bandcoaching', classMinAge: null, classMaxAge: null },
		},
	});
});

function prepareSoloCourseContext(): void {
	agreementsCoursesConverter.prepareContext?.({
		...emptyImportExtraDocs('agreements_courses'),
		'schedule_frequencies.jsonl': [{ _id: { $oid: 'df-1' }, value: '1x30m/1wk' }],
		'courses.jsonl': [
			{
				_id: { $oid: 'course-1' },
				name: 'Piano',
				maxparticipants: 1,
				frequency_mnd_prices: [{ durationfreq: { $oid: 'df-1' }, price: 50, startdate: '2026-01-01' }],
			},
		],
	});
}

function prepareGroupCourseContext(): void {
	agreementsCoursesConverter.prepareContext?.({
		...emptyImportExtraDocs('agreements_courses'),
		'schedule_frequencies.jsonl': [{ _id: { $oid: 'df-1' }, value: '1x60m/1wk' }],
		'courses.jsonl': [
			{
				_id: { $oid: 'course-group' },
				name: 'Bandles',
				maxparticipants: 8,
				frequency_mnd_prices: [{ durationfreq: { $oid: 'df-1' }, price: 20, startdate: '2026-01-01' }],
			},
		],
	});
}

function soloIdMap(): MongoIdMap {
	let idMap = createEmptyIdMap();
	idMap = setMappedId(idMap, 'student', 'student-1', 'student-uuid');
	idMap = setMappedId(idMap, 'teacher', 'teacher-1', 'teacher-uuid');
	idMap = setMappedId(idMap, 'lesson_type', 'course-1', 'lesson-type-uuid');
	idMap = setMappedId(idMap, 'lesson_form', 'course-1', 'lesson-form-uuid');
	return setMappedId(idMap, 'lesson_form_option', lessonFormOptionMapKey('course-1', 30, 'weekly'), 'option-uuid');
}

function groupIdMap(): MongoIdMap {
	let idMap = createEmptyIdMap();
	idMap = setMappedId(idMap, 'student', 'student-1', 'student-uuid-1');
	idMap = setMappedId(idMap, 'student', 'student-2', 'student-uuid-2');
	idMap = setMappedId(idMap, 'teacher', 'teacher-1', 'teacher-uuid');
	idMap = setMappedId(idMap, 'lesson_type', 'course-group', 'lesson-type-uuid');
	idMap = setMappedId(idMap, 'lesson_form', 'course-group', 'lesson-form-uuid');
	return setMappedId(
		idMap,
		'lesson_form_option',
		lessonFormOptionMapKey('course-group', 60, 'weekly'),
		'option-uuid',
	);
}

const soloAgreementDoc = {
	_id: { $oid: 'agreement-1' },
	course: { $oid: 'course-1' },
	student: { $oid: 'student-1' },
	teacher: { $oid: 'teacher-1' },
	durationfreq: { $oid: 'df-1' },
	paymenttype: 'incasso',
	startdate: '2024-08-26',
	schedule: [{ startdatetime: '2026-02-24T19:35:52Z' }],
	events: [],
	processed: [],
	extra_costs: [],
	debtor: { $oid: 'debtor-1' },
	numberoflessons: 10,
	autorenewal: true,
	custom_monthly_price: false,
	enddate: '2025-01-01',
	funding: null,
	haltbilling: false,
	noscheduling: false,
	teacher_notes: 'note',
	mystery_field: true,
};

const groupAgreementDocs = [
	{
		_id: { $oid: 'agreement-1' },
		course: { $oid: 'course-group' },
		student: { $oid: 'student-1' },
		teacher: { $oid: 'teacher-1' },
		durationfreq: { $oid: 'df-1' },
		paymenttype: 'incasso',
		startdate: '2024-08-26',
		schedule: [{ startdatetime: '2026-02-24T19:00:00Z' }],
	},
	{
		_id: { $oid: 'agreement-2' },
		course: { $oid: 'course-group' },
		student: { $oid: 'student-2' },
		teacher: { $oid: 'teacher-1' },
		durationfreq: { $oid: 'df-1' },
		paymenttype: 'incasso',
		startdate: '2024-09-01',
		schedule: [{ startdatetime: '2026-02-24T19:00:00Z' }],
	},
];

describe('agreementsCoursesConverter solo mapping', () => {
	it('creates rows from prepared context and id-map', () => {
		prepareSoloCourseContext();
		let nextId = 0;
		const ids = ['agreement-uuid', 'class-uuid'];
		const batch = agreementsCoursesConverter.buildBatch?.(
			[soloAgreementDoc],
			emptyImportExtraDocs('agreements_courses'),
			soloIdMap(),
			() => ids[nextId++] ?? 'overflow',
		);

		expect(batch?.report.created).toBe(1);
		expect(batch?.report.failed).toBe(0);
		expect(batch?.sqlRows).toHaveLength(1);
		expect(batch?.sqlRows[0]?.agreementId).toBe('agreement-uuid');
		expect(batch?.sqlRows[0]?.priceYouthCents).toBe(5000);
		expect(batch?.sqlRows[0]?.endDate).toBe('2025-01-01');
		expect(batch?.sqlRows[0]?.lessonFormMaxParticipants).toBe(1);
		expect(batch?.sqlRows[0]?.scheduledClassId).toBe('class-uuid');
		expect(batch?.idMap.lesson_agreement?.['agreement-1']).toBe('agreement-uuid');
	});

	it('records skipped and ignored Mongo keys', () => {
		prepareSoloCourseContext();
		const batch = agreementsCoursesConverter.buildBatch?.(
			[soloAgreementDoc],
			emptyImportExtraDocs('agreements_courses'),
			soloIdMap(),
			() => 'agreement-uuid',
		);

		expect(batch?.report.skippedKeys).toEqual(['mystery_field']);
		expect(batch?.report.ignoredKeys).toEqual([
			'custom_monthly_price',
			'debtor',
			'extra_costs',
			'funding',
			'haltbilling',
			'noscheduling',
			'paymenttype',
			'processed',
			'teacher_notes',
		]);
	});
});

describe('agreementsCoursesConverter group coalescing', () => {
	it('attaches a shared scheduled_class id for same-slot members', () => {
		prepareGroupCourseContext();
		let nextId = 0;
		const ids = ['agreement-uuid-1', 'agreement-uuid-2', 'class-uuid'];
		const batch = agreementsCoursesConverter.buildBatch?.(
			groupAgreementDocs,
			emptyImportExtraDocs('agreements_courses'),
			groupIdMap(),
			() => ids[nextId++] ?? 'overflow',
		);

		expect(batch?.sqlRows).toHaveLength(2);
		expect(batch?.sqlRows[0]?.lessonFormMaxParticipants).toBe(8);
		expect(batch?.sqlRows[1]?.lessonFormMaxParticipants).toBe(8);
		expect(batch?.sqlRows[0]?.scheduledClassId).toBe('class-uuid');
		expect(batch?.sqlRows[1]?.scheduledClassId).toBe('class-uuid');
		expect(Object.values(batch?.idMap.scheduled_class ?? {})).toEqual(['class-uuid']);
	});

	it('emits one scheduled class in SQL', () => {
		prepareGroupCourseContext();
		let nextId = 0;
		const ids = ['agreement-uuid-1', 'agreement-uuid-2', 'class-uuid'];
		const batch = agreementsCoursesConverter.buildBatch?.(
			groupAgreementDocs,
			emptyImportExtraDocs('agreements_courses'),
			groupIdMap(),
			() => ids[nextId++] ?? 'overflow',
		);

		const sql = agreementsCoursesConverter.buildSql(batch?.sqlRows ?? []);
		expect(sql).toContain('INSERT INTO public.scheduled_classes');
		expect(sql).toContain("'class-uuid'::uuid");
		expect(sql).not.toContain('lesson_groups');
	});
});
