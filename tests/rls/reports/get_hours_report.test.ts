import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAs } from '../../db';
import { unwrap } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { fixtures, type ScheduledClassRow } from '../fixtures';
import { APP_SETTINGS } from '../seed-data-constants';
import { TestUsers } from '../test-users';

let initialState: DatabaseState;
const { setupState, verifyState } = setupDatabaseStateVerification();

beforeAll(async () => {
	initialState = await setupState();
});

afterAll(async () => {
	await verifyState(initialState);
});

const wideRange = {
	p_start_date: '2020-01-01',
	p_end_date: '2030-12-31',
};

/** ISO date strings (YYYY-MM-DD); lexicographic order matches chronological. */
function maxIsoDate(a: string, b: string): string {
	return a >= b ? a : b;
}

function minIsoDate(a: string, b: string): string {
	return a <= b ? a : b;
}

function utcDayOfWeek(iso: string): number {
	return new Date(`${iso}T12:00:00.000Z`).getUTCDay();
}

/** Calendar days between two ISO dates (matches PostgreSQL `date - date` for whole dates). */
function calendarDaysBetween(startIso: string, endIso: string): number {
	const a = new Date(`${startIso}T12:00:00.000Z`);
	const b = new Date(`${endIso}T12:00:00.000Z`);
	return Math.round((b.getTime() - a.getTime()) / 86400000);
}

function matchesFrequencyOnDate(frequency: string, startDate: string, occurrenceIso: string): boolean {
	if (frequency === 'biweekly') return calendarDaysBetween(startDate, occurrenceIso) % 14 === 0;
	if (frequency === 'monthly') return calendarDaysBetween(startDate, occurrenceIso) % 28 === 0;
	return true;
}

/** Age bucket used by get_hours_report (PostgreSQL AGE(occurrence_date, date_of_birth)). */
function ageCategoryOnOccurrenceDate(studentUserId: string, occurrenceIso: string): 'youth' | 'adult' | 'unknown' {
	const profile = fixtures.allProfiles.find((p) => p.user_id === studentUserId);
	if (!profile?.date_of_birth) return 'unknown';
	const occ = new Date(`${occurrenceIso}T12:00:00.000Z`);
	const dob = new Date(`${profile.date_of_birth}T12:00:00.000Z`);
	let age = occ.getUTCFullYear() - dob.getUTCFullYear();
	const m = occ.getUTCMonth() - dob.getUTCMonth();
	if (m < 0 || (m === 0 && occ.getUTCDate() < dob.getUTCDate())) age--;
	return age >= APP_SETTINGS.VAT.age_threshold_years ? 'adult' : 'youth';
}

type HoursReportRow = {
	source_type: string;
	teacher_user_id: string | null;
	teacher_name?: string | null;
	lesson_type_id?: string | null;
	lesson_type_name?: string | null;
	lesson_type_color?: string | null;
	lesson_type_icon?: string | null;
	lesson_count?: number;
	total_minutes?: number;
	age_category?: string;
	project_id?: string | null;
	project_name?: string | null;
};

function rowsFromReport(raw: unknown): HoursReportRow[] {
	const body = raw as { data?: unknown };
	if (!Array.isArray(body.data)) return [];
	return body.data as HoursReportRow[];
}

function classOccursOnDate(scheduledClass: ScheduledClassRow, occurrenceIso: string): boolean {
	if (scheduledClass.class_status !== 'active') return false;
	if (occurrenceIso < scheduledClass.start_date) return false;
	if (scheduledClass.end_date != null && occurrenceIso > scheduledClass.end_date) return false;
	if (scheduledClass.day_of_week !== utcDayOfWeek(occurrenceIso)) return false;
	return matchesFrequencyOnDate(scheduledClass.frequency, scheduledClass.start_date, occurrenceIso);
}

function agreementCoversDate(agreement: (typeof fixtures.allLessonAgreements)[number], occurrenceIso: string): boolean {
	if (occurrenceIso < agreement.start_date) return false;
	if (agreement.end_date != null && occurrenceIso > agreement.end_date) return false;
	return true;
}

function attendingAgreementsOnClass(
	scheduledClass: ScheduledClassRow,
	occurrenceIso: string,
): (typeof fixtures.allLessonAgreements)[number][] {
	return fixtures.allLessonAgreements.filter(
		(agreement) =>
			agreement.scheduled_class_id === scheduledClass.id && agreementCoversDate(agreement, occurrenceIso),
	);
}

type LessonAgg = {
	lesson_type_id: string;
	age_category: string;
	lesson_count: number;
	total_minutes: number;
};

function sortLessonAggs(rows: LessonAgg[]): LessonAgg[] {
	return [...rows].sort((a, b) => {
		const c = a.lesson_type_id.localeCompare(b.lesson_type_id);
		if (c !== 0) return c;
		return a.age_category.localeCompare(b.age_category);
	});
}

function addWeightedLesson(
	map: Map<string, LessonAgg>,
	lessonTypeId: string,
	ageCategory: string,
	lessonCount: number,
	totalMinutes: number,
): void {
	const key = `${lessonTypeId}:${ageCategory}`;
	const cur = map.get(key) ?? {
		lesson_type_id: lessonTypeId,
		age_category: ageCategory,
		lesson_count: 0,
		total_minutes: 0,
	};
	cur.lesson_count += lessonCount;
	cur.total_minutes += totalMinutes;
	map.set(key, cur);
}

/**
 * Mirrors get_hours_report class_occurrences + attending split for one calendar day.
 * One class occurrence with attending students is one teaching unit.
 */
function expectedLessonAggregatesForTeacherOnDate(teacherUserId: string, occurrenceIso: string): LessonAgg[] {
	const map = new Map<string, LessonAgg>();
	for (const scheduledClass of fixtures.allScheduledClasses) {
		if (scheduledClass.teacher_user_id !== teacherUserId) continue;
		if (!classOccursOnDate(scheduledClass, occurrenceIso)) continue;
		const attending = attendingAgreementsOnClass(scheduledClass, occurrenceIso);
		if (attending.length === 0) continue;
		const countWeight = 1;
		const minutesWeight = scheduledClass.duration_minutes / attending.length;
		for (const agreement of attending) {
			addWeightedLesson(
				map,
				scheduledClass.lesson_type_id,
				ageCategoryOnOccurrenceDate(agreement.student_user_id, occurrenceIso),
				countWeight,
				minutesWeight,
			);
		}
	}
	return sortLessonAggs([...map.values()]);
}

function eachIsoDateInclusive(start: string, end: string): string[] {
	const dates: string[] = [];
	const d = new Date(`${start}T12:00:00.000Z`);
	const endD = new Date(`${end}T12:00:00.000Z`);
	while (d <= endD) {
		dates.push(d.toISOString().slice(0, 10));
		d.setUTCDate(d.getUTCDate() + 1);
	}
	return dates;
}

function expectedLessonAggregatesForStudent(studentUserId: string, rangeStart: string, rangeEnd: string): LessonAgg[] {
	const map = new Map<string, LessonAgg>();
	for (const agreement of fixtures.allLessonAgreements) {
		if (agreement.student_user_id !== studentUserId) continue;
		const scheduledClass = fixtures.requireClassForAgreement(agreement);
		const start = maxIsoDate(rangeStart, maxIsoDate(scheduledClass.start_date, agreement.start_date));
		const classEnd = scheduledClass.end_date ?? rangeEnd;
		const agreementEnd = agreement.end_date ?? rangeEnd;
		const end = minIsoDate(rangeEnd, minIsoDate(classEnd, agreementEnd));
		for (const occurrenceIso of eachIsoDateInclusive(start, end)) {
			if (!classOccursOnDate(scheduledClass, occurrenceIso)) continue;
			if (!agreementCoversDate(agreement, occurrenceIso)) continue;
			const attending = attendingAgreementsOnClass(scheduledClass, occurrenceIso);
			addWeightedLesson(
				map,
				scheduledClass.lesson_type_id,
				ageCategoryOnOccurrenceDate(studentUserId, occurrenceIso),
				1 / attending.length,
				scheduledClass.duration_minutes / attending.length,
			);
		}
	}
	return sortLessonAggs([...map.values()]);
}

function requireFirstClassOccurrence(
	agreement: (typeof fixtures.allLessonAgreements)[number],
	rangeEnd: string,
): string {
	const scheduledClass = fixtures.requireClassForAgreement(agreement);
	const start = maxIsoDate(scheduledClass.start_date, agreement.start_date);
	const classEnd = scheduledClass.end_date ?? rangeEnd;
	const agreementEnd = agreement.end_date ?? rangeEnd;
	const end = minIsoDate(rangeEnd, minIsoDate(classEnd, agreementEnd));
	const match = eachIsoDateInclusive(start, end).find((iso) => classOccursOnDate(scheduledClass, iso));
	if (match == null) {
		throw new Error('seed: expected a class occurrence in the agreement window');
	}
	return match;
}

function sortLessonRows(rows: HoursReportRow[]): HoursReportRow[] {
	return [...rows].sort((a, b) => {
		const c = (a.lesson_type_id ?? '').localeCompare(b.lesson_type_id ?? '');
		if (c !== 0) return c;
		return (a.age_category ?? '').localeCompare(b.age_category ?? '');
	});
}

describe('RPC: get_hours_report', () => {
	it('staff receives json with data array', async () => {
		const db = await createClientAs(TestUsers.STAFF_ONE);
		const raw = unwrap(await db.rpc('get_hours_report', wideRange));
		expect(raw && typeof raw === 'object').toBe(true);
		const body = raw as { data: unknown };
		expect(Array.isArray(body.data)).toBe(true);
	});

	it('teacher with p_teacher_user_id returns json with data array', async () => {
		const db = await createClientAs(TestUsers.TEACHER_ALICE);
		const aliceId = fixtures.requireTeacherId(TestUsers.TEACHER_ALICE);
		const raw = unwrap(
			await db.rpc('get_hours_report', {
				...wideRange,
				p_teacher_user_id: aliceId,
			}),
		);
		const body = raw as { data: unknown };
		expect(Array.isArray(body.data)).toBe(true);
	});

	it('student call succeeds with structured payload', async () => {
		const db = await createClientAs(TestUsers.STUDENT_020);
		const raw = unwrap(await db.rpc('get_hours_report', wideRange));
		const body = raw as { data: unknown };
		expect(Array.isArray(body.data)).toBe(true);
	});

	it('student 020: aggregated lesson rows for weekly Drums with Alice (wide range ∩ class dates)', async () => {
		const db = await createClientAs(TestUsers.STUDENT_020);
		const studentId = fixtures.requireUserId(TestUsers.STUDENT_020);
		const aliceId = fixtures.requireTeacherId(TestUsers.TEACHER_ALICE);
		const drumsId = fixtures.requireLessonTypeId('Drums');
		const agreement = fixtures.requireAgreement(TestUsers.STUDENT_020, TestUsers.TEACHER_ALICE);
		const expected = expectedLessonAggregatesForStudent(studentId, wideRange.p_start_date, wideRange.p_end_date);

		const raw = unwrap(await db.rpc('get_hours_report', wideRange));
		const lessonRows = sortLessonRows(rowsFromReport(raw).filter((r) => r.source_type === 'lesson'));

		expect(lessonRows).toHaveLength(expected.length);
		expect(lessonRows).toEqual(
			expected.map((row) =>
				expect.objectContaining({
					source_type: 'lesson',
					teacher_user_id: aliceId,
					lesson_type_id: drumsId,
					lesson_count: row.lesson_count,
					total_minutes: row.total_minutes,
					age_category: row.age_category,
					project_id: null,
					project_name: null,
				}),
			),
		);
		expect(agreement.lesson_type_id).toBe(drumsId);
	});

	it('student 020: no lesson rows reference teachers they have no agreement with', async () => {
		const db = await createClientAs(TestUsers.STUDENT_020);
		const bobId = fixtures.requireTeacherId(TestUsers.TEACHER_BOB);
		const aliceId = fixtures.requireTeacherId(TestUsers.TEACHER_ALICE);

		const raw = unwrap(await db.rpc('get_hours_report', wideRange));
		const lessonRows = rowsFromReport(raw).filter((r) => r.source_type === 'lesson');

		expect([...new Set(lessonRows.map((r) => r.teacher_user_id))]).toEqual([aliceId]);
		expect(lessonRows.filter((r) => r.teacher_user_id === bobId)).toHaveLength(0);
	});

	it('teacher Alice on one class day: lesson rows match seed (one occurrence is one teaching unit)', async () => {
		const db = await createClientAs(TestUsers.TEACHER_ALICE);
		const aliceId = fixtures.requireTeacherId(TestUsers.TEACHER_ALICE);
		const agreement = fixtures.requireAgreement(TestUsers.STUDENT_020, TestUsers.TEACHER_ALICE);
		const occurrence = requireFirstClassOccurrence(agreement, '2099-12-31');
		const expected = expectedLessonAggregatesForTeacherOnDate(aliceId, occurrence);

		const raw = unwrap(
			await db.rpc('get_hours_report', {
				p_start_date: occurrence,
				p_end_date: occurrence,
				p_teacher_user_id: aliceId,
			}),
		);
		const lessonRows = sortLessonRows(rowsFromReport(raw).filter((r) => r.source_type === 'lesson'));

		expect(lessonRows).toEqual(
			expected.map((row) =>
				expect.objectContaining({
					source_type: 'lesson',
					teacher_user_id: aliceId,
					lesson_type_id: row.lesson_type_id,
					age_category: row.age_category,
					lesson_count: row.lesson_count,
					total_minutes: row.total_minutes,
				}),
			),
		);
	});

	it('teacher Alice filtering by Bob teacher id yields no lesson rows', async () => {
		const db = await createClientAs(TestUsers.TEACHER_ALICE);
		const bobId = fixtures.requireTeacherId(TestUsers.TEACHER_BOB);
		const raw = unwrap(
			await db.rpc('get_hours_report', {
				...wideRange,
				p_teacher_user_id: bobId,
			}),
		);
		const lessonRows = rowsFromReport(raw).filter((r) => r.source_type === 'lesson');
		expect(lessonRows).toHaveLength(0);
	});

	it('staff report includes Alice and Bob as lesson teachers (seed has weekly classes for both)', async () => {
		const db = await createClientAs(TestUsers.STAFF_ONE);
		const aliceId = fixtures.requireTeacherId(TestUsers.TEACHER_ALICE);
		const bobId = fixtures.requireTeacherId(TestUsers.TEACHER_BOB);

		const raw = unwrap(await db.rpc('get_hours_report', wideRange));
		const lessonRows = rowsFromReport(raw).filter((r) => r.source_type === 'lesson');
		const teacherIds = new Set(lessonRows.map((r) => r.teacher_user_id));

		expect(teacherIds.has(aliceId)).toBe(true);
		expect(teacherIds.has(bobId)).toBe(true);
	});

	it('single class day: student 020 sees exactly one occurrence (weekly Drums)', async () => {
		const db = await createClientAs(TestUsers.STUDENT_020);
		const studentId = fixtures.requireUserId(TestUsers.STUDENT_020);
		const aliceId = fixtures.requireTeacherId(TestUsers.TEACHER_ALICE);
		const drumsId = fixtures.requireLessonTypeId('Drums');
		const agreement = fixtures.requireAgreement(TestUsers.STUDENT_020, TestUsers.TEACHER_ALICE);
		const scheduledClass = fixtures.requireClassForAgreement(agreement);
		const occurrence = requireFirstClassOccurrence(agreement, '2099-12-31');
		const ageCat = ageCategoryOnOccurrenceDate(studentId, occurrence);

		const raw = unwrap(
			await db.rpc('get_hours_report', {
				p_start_date: occurrence,
				p_end_date: occurrence,
			}),
		);
		const lessonRows = rowsFromReport(raw).filter((r) => r.source_type === 'lesson');

		expect(lessonRows).toEqual([
			expect.objectContaining({
				source_type: 'lesson',
				teacher_user_id: aliceId,
				lesson_type_id: drumsId,
				lesson_count: 1,
				total_minutes: scheduledClass.duration_minutes,
				age_category: ageCat,
			}),
		]);
	});
});
