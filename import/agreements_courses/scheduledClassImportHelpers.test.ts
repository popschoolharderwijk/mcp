import { describe, expect, it } from 'bun:test';
import { createEmptyIdMap, getMappedId, setMappedId } from '../shared/idMapHelpers';
import {
	attachScheduledClassesToAgreementRows,
	computeClassStartDate,
	scheduledClassSlotKey,
} from './scheduledClassImportHelpers';
import type { AgreementCourseSqlRow } from './types';

const CLASS_A = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const CLASS_B = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const TEACHER = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
const LESSON_TYPE = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
const LESSON_FORM = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
const OPTION = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
const STUDENT_1 = '11111111-1111-1111-1111-111111111111';
const STUDENT_2 = '22222222-2222-2222-2222-222222222222';
const STUDENT_3 = '33333333-3333-3333-3333-333333333333';

function baseRow(overrides: Partial<AgreementCourseSqlRow> = {}): AgreementCourseSqlRow {
	return {
		mongoOid: 'agreement-oid',
		agreementId: '99999999-9999-9999-9999-999999999999',
		studentUserId: STUDENT_1,
		teacherUserId: TEACHER,
		studentMongoOid: 'student-oid',
		teacherMongoOid: 'teacher-oid',
		lessonTypeId: LESSON_TYPE,
		lessonFormId: LESSON_FORM,
		lessonFormOptionId: OPTION,
		lessonFormMaxParticipants: 8,
		classMinAge: null,
		classMaxAge: null,
		courseOid: 'course-group',
		durationMinutes: 60,
		frequency: 'weekly',
		priceYouthCents: 2000,
		priceAdultCents: 2000,
		dayOfWeek: 2,
		startTime: '19:00:00',
		startDate: '2024-08-26',
		scheduleSlotDate: '2024-08-26',
		endDate: null,
		isActive: true,
		notes: null,
		signupSource: 'staff',
		synthesizeLessonFormOption: false,
		optionWarning: null,
		eventsMismatchWarning: null,
		scheduledClassId: null,
		classSlotKey: null,
		phaseShiftDeviation: null,
		...overrides,
	};
}

function attachWithIds(rows: AgreementCourseSqlRow[], ids: string[]) {
	let nextId = 0;
	return attachScheduledClassesToAgreementRows(rows, createEmptyIdMap(), () => ids[nextId++] ?? 'overflow');
}

describe('computeClassStartDate', () => {
	it('aligns start date forward to the matching weekday', () => {
		expect(computeClassStartDate('2024-08-26', 2)).toBe('2024-08-27');
	});

	it('keeps the date when it already matches the weekday', () => {
		expect(computeClassStartDate('2024-08-27', 2)).toBe('2024-08-27');
	});
});

describe('attachScheduledClassesToAgreementRows', () => {
	it('gives each max-1 agreement its own class', () => {
		const rows = [
			baseRow({
				mongoOid: 'solo-a',
				agreementId: 'a1-uuid',
				lessonFormMaxParticipants: 1,
			}),
			baseRow({
				mongoOid: 'solo-b',
				agreementId: 'a2-uuid',
				studentUserId: STUDENT_2,
				lessonFormMaxParticipants: 1,
			}),
		];
		const result = attachWithIds(rows, [CLASS_A, CLASS_B]);
		expect(result.classes).toHaveLength(2);
		expect(result.rows[0]?.scheduledClassId).toBe(CLASS_A);
		expect(result.rows[1]?.scheduledClassId).toBe(CLASS_B);
	});

	it('shares one duo class for the same slot when max is 2', () => {
		const rows = [
			baseRow({
				mongoOid: 'duo-a',
				agreementId: 'a1-uuid',
				lessonFormMaxParticipants: 2,
			}),
			baseRow({
				mongoOid: 'duo-b',
				agreementId: 'a2-uuid',
				studentUserId: STUDENT_2,
				lessonFormMaxParticipants: 2,
			}),
		];
		const result = attachWithIds(rows, [CLASS_A, CLASS_B]);
		expect(result.classes).toHaveLength(1);
		expect(result.rows[0]?.scheduledClassId).toBe(CLASS_A);
		expect(result.rows[1]?.scheduledClassId).toBe(CLASS_A);
	});

	it('shares one group class across members of the same slot', () => {
		const rows = [
			baseRow({ mongoOid: 'a1', agreementId: 'a1-uuid', startDate: '2024-09-01' }),
			baseRow({
				mongoOid: 'a2',
				agreementId: 'a2-uuid',
				studentUserId: STUDENT_2,
				startDate: '2024-08-26',
				endDate: '2025-06-01',
			}),
		];
		const result = attachWithIds(rows, [CLASS_A, CLASS_B]);
		expect(result.classes).toHaveLength(1);
		expect(result.rows[0]?.scheduledClassId).toBe(CLASS_A);
		expect(result.rows[1]?.scheduledClassId).toBe(CLASS_A);
		expect(getMappedId(result.idMap, 'scheduled_class', scheduledClassSlotKey(rows[0]))).toBe(CLASS_A);
		expect(result.classes[0]?.startDate).toBe('2024-08-26');
		expect(result.classes[0]?.endDate).toBeNull();
	});

	it('splits group classes when class age cohorts differ', () => {
		const rows = [
			baseRow({ mongoOid: 'a1', agreementId: 'a1-uuid', classMinAge: 8, classMaxAge: 11 }),
			baseRow({
				mongoOid: 'a2',
				agreementId: 'a2-uuid',
				studentUserId: STUDENT_2,
				classMinAge: 12,
				classMaxAge: 14,
			}),
		];
		const result = attachWithIds(rows, [CLASS_A, CLASS_B]);
		expect(result.classes).toHaveLength(2);
		expect(result.rows[0]?.scheduledClassId).toBe(CLASS_A);
		expect(result.rows[1]?.scheduledClassId).toBe(CLASS_B);
	});

	it('splits biweekly members when latest agenda dates are on opposite phases', () => {
		const rows = [
			baseRow({
				mongoOid: 'phase-a',
				agreementId: 'phase-a-uuid',
				frequency: 'biweekly',
				startDate: '2026-02-10',
				scheduleSlotDate: '2026-09-15',
				startTime: '18:00:00',
			}),
			baseRow({
				mongoOid: 'phase-b',
				agreementId: 'phase-b-uuid',
				studentUserId: STUDENT_2,
				frequency: 'biweekly',
				startDate: '2026-10-27',
				scheduleSlotDate: '2026-10-27',
				startTime: '18:00:00',
			}),
			baseRow({
				mongoOid: 'phase-c',
				agreementId: 'phase-c-uuid',
				studentUserId: STUDENT_3,
				frequency: 'biweekly',
				startDate: '2026-02-10',
				scheduleSlotDate: '2026-09-15',
				startTime: '18:00:00',
			}),
		];
		const datesByAgreement = new Map<string, readonly string[]>([
			['phase-a', ['2026-09-15', '2027-07-06']],
			['phase-c', ['2026-09-15', '2027-07-06']],
			['phase-b', ['2026-10-27', '2027-07-13']],
		]);
		let nextId = 0;
		const result = attachScheduledClassesToAgreementRows(
			rows,
			createEmptyIdMap(),
			() => [CLASS_A, CLASS_B][nextId++] ?? 'overflow',
			datesByAgreement,
		);

		expect(result.classes).toHaveLength(2);
		expect(result.rows[0]?.scheduledClassId).toBe(CLASS_A);
		expect(result.rows[2]?.scheduledClassId).toBe(CLASS_A);
		expect(result.rows[1]?.scheduledClassId).toBe(CLASS_B);
	});

	it('reuses an existing scheduled_class id from the id-map', () => {
		const row = baseRow();
		const slotKey = scheduledClassSlotKey(row);
		const idMap = setMappedId(createEmptyIdMap(), 'scheduled_class', slotKey, CLASS_A);
		const result = attachScheduledClassesToAgreementRows([row], idMap, () => CLASS_B);
		expect(result.classes[0]?.scheduledClassId).toBe(CLASS_A);
		expect(result.rows[0]?.scheduledClassId).toBe(CLASS_A);
	});
});
