/**
 * RLS and RPC authorization for agenda_event_deviations.
 *
 * Lesson appointments from scheduled classes can be modified via deviations:
 * - Teachers CAN reschedule/cancel lessons for their own scheduled classes
 * - Students CANNOT reschedule/cancel lessons
 * - Staff/admin/site_admin CAN reschedule/cancel any lessons
 *
 * Deviation-modifying RPCs (shift_recurring_deviation_to_next_week,
 * end_recurring_deviation_from_week, ensure_week_shows_original_slot) may only be
 * called by the owner of the agenda event (teacher for scheduled_class-backed events) or by privileged users.
 */

import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { addDaysToDateStr, formatDateToDb, getDateForDayOfWeek } from '../../../src/lib/date/date-format';
import { createClientAs, createClientBypassRLS } from '../../db';
import type { AgendaEventDeviationInsert } from '../../types';
import { unwrap, unwrapError } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { deleteTempScheduledClass, fixtures, insertTempClassAndAgreement } from '../fixtures';
import { TestUsers } from '../test-users';

let initialState: DatabaseState;
const { setupState, verifyState } = setupDatabaseStateVerification();

const dbNoRLS = createClientBypassRLS();

const studentUserId = fixtures.requireUserId(TestUsers.STUDENT_009);
const teacherUserId = fixtures.requireTeacherId(TestUsers.TEACHER_ALICE);

let fixtureClassId = '';

beforeAll(async () => {
	initialState = await setupState();
	const created = await insertTempClassAndAgreement({
		studentUserId,
		slot: {
			teacherUserId,
			lessonTypeName: 'Gitaar',
			lessonFormName: 'Privé',
			durationMinutes: 30,
			frequency: 'weekly',
			dayOfWeek: 1,
			startTime: '19:00',
			startDate: '2025-09-01',
		},
		startDate: '2025-09-01',
	});
	fixtureClassId = created.classId;
});

afterAll(async () => {
	await deleteTempScheduledClass(fixtureClassId);
	await verifyState(initialState);
});

/** Get agenda_event id for the fixture scheduled class (created by trigger). */
async function getAgendaEventIdForClass(): Promise<string> {
	const { data: row } = await dbNoRLS
		.from('agenda_events')
		.select('id')
		.eq('source_type', 'scheduled_class')
		.eq('source_id', fixtureClassId)
		.single();
	if (!row?.id) throw new Error(`No agenda_event found for scheduled class ${fixtureClassId}`);
	return row.id;
}

/** Next Monday from today (YYYY-MM-DD). */
function nextMonday(): string {
	const today = new Date();
	const monday = getDateForDayOfWeek(1, today);
	if (monday.getTime() <= today.getTime()) {
		return addDaysToDateStr(formatDateToDb(monday), 7);
	}
	return formatDateToDb(monday);
}

function addDays(dateStr: string, days: number): string {
	return addDaysToDateStr(dateStr, days);
}

type AgendaEventTimeRow = { id: string; start_time: string };

function requireAgendaEventTime(value: unknown): AgendaEventTimeRow {
	if (
		typeof value !== 'object' ||
		value === null ||
		!('id' in value) ||
		!('start_time' in value) ||
		typeof (value as AgendaEventTimeRow).start_time !== 'string'
	) {
		throw new Error('Invalid AgendaEventTimeRow');
	}
	return value as AgendaEventTimeRow;
}

describe('Teacher CAN create deviations for their own scheduled classes', () => {
	it('teacher can insert deviation to reschedule a lesson', async () => {
		const teacherDb = await createClientAs(TestUsers.TEACHER_ALICE);

		const eventId = await getAgendaEventIdForClass();
		const evRow = requireAgendaEventTime(
			unwrap(await dbNoRLS.from('agenda_events').select('id, start_time').eq('id', eventId).single()),
		);
		const weekDate = nextMonday();
		const startTime = evRow.start_time.substring(0, 5);
		const actualDate = addDays(weekDate, 1);
		const insertRow: AgendaEventDeviationInsert = {
			event_id: eventId,
			original_date: weekDate,
			original_start_time: startTime,
			actual_date: actualDate,
			actual_start_time: '15:00',
			is_cancelled: false,
			spans_future_occurrences: false,
		};

		const [inserted] = unwrap(await teacherDb.from('agenda_event_deviations').insert(insertRow).select('id'));
		expect(inserted.id).toBeDefined();

		await teacherDb.from('agenda_event_deviations').delete().eq('id', inserted.id);
	});

	it('teacher can insert deviation to cancel a single lesson', async () => {
		const teacherDb = await createClientAs(TestUsers.TEACHER_ALICE);

		const eventId = await getAgendaEventIdForClass();
		const evRow = requireAgendaEventTime(
			unwrap(await dbNoRLS.from('agenda_events').select('id, start_time').eq('id', eventId).single()),
		);
		const weekDate = nextMonday();
		const startTime = evRow.start_time.substring(0, 5);
		const insertRow: AgendaEventDeviationInsert = {
			event_id: eventId,
			original_date: weekDate,
			original_start_time: startTime,
			actual_date: weekDate,
			actual_start_time: startTime,
			is_cancelled: true,
			reason: 'Ziek',
			spans_future_occurrences: false,
		};

		const [inserted] = unwrap(await teacherDb.from('agenda_event_deviations').insert(insertRow).select('id'));
		expect(inserted.id).toBeDefined();

		await teacherDb.from('agenda_event_deviations').delete().eq('id', inserted.id);
	});

	it('teacher can update their own deviation', async () => {
		const teacherDb = await createClientAs(TestUsers.TEACHER_ALICE);

		const eventId = await getAgendaEventIdForClass();
		const evRow = requireAgendaEventTime(
			unwrap(await dbNoRLS.from('agenda_events').select('id, start_time').eq('id', eventId).single()),
		);
		const weekDate = nextMonday();
		const startTime = evRow.start_time.substring(0, 5);
		const insertRow: AgendaEventDeviationInsert = {
			event_id: eventId,
			original_date: weekDate,
			original_start_time: startTime,
			actual_date: weekDate,
			actual_start_time: '16:00',
			is_cancelled: false,
			spans_future_occurrences: false,
		};

		const [inserted] = unwrap(await teacherDb.from('agenda_event_deviations').insert(insertRow).select('id'));

		const [updated] = unwrap(
			await teacherDb
				.from('agenda_event_deviations')
				.update({ actual_start_time: '17:00', reason: 'Gewijzigd' })
				.eq('id', inserted.id)
				.select('actual_start_time, reason'),
		);

		expect(updated.actual_start_time).toBe('17:00:00');
		expect(updated.reason).toBe('Gewijzigd');

		await teacherDb.from('agenda_event_deviations').delete().eq('id', inserted.id);
	});

	it('teacher can delete their own deviation', async () => {
		const teacherDb = await createClientAs(TestUsers.TEACHER_ALICE);

		const eventId = await getAgendaEventIdForClass();
		const evRow = requireAgendaEventTime(
			unwrap(await dbNoRLS.from('agenda_events').select('id, start_time').eq('id', eventId).single()),
		);
		const weekDate = nextMonday();
		const startTime = evRow.start_time.substring(0, 5);
		const insertRow: AgendaEventDeviationInsert = {
			event_id: eventId,
			original_date: weekDate,
			original_start_time: startTime,
			actual_date: weekDate,
			actual_start_time: '18:00',
			is_cancelled: false,
			spans_future_occurrences: false,
		};

		const [inserted] = unwrap(await teacherDb.from('agenda_event_deviations').insert(insertRow).select('id'));

		unwrap(await teacherDb.from('agenda_event_deviations').delete().eq('id', inserted.id));

		const { data: remaining } = await dbNoRLS.from('agenda_event_deviations').select('id').eq('id', inserted.id);
		expect(remaining ?? []).toHaveLength(0);
	});
});

describe('Student CANNOT create deviations for scheduled classes', () => {
	it('student cannot insert deviation to reschedule their own lesson', async () => {
		const studentDb = await createClientAs(TestUsers.STUDENT_009);

		const eventId = await getAgendaEventIdForClass();
		const evRow = requireAgendaEventTime(
			unwrap(await dbNoRLS.from('agenda_events').select('id, start_time').eq('id', eventId).single()),
		);
		const weekDate = nextMonday();
		const startTime = evRow.start_time.substring(0, 5);
		const insertRow: AgendaEventDeviationInsert = {
			event_id: eventId,
			original_date: weekDate,
			original_start_time: startTime,
			actual_date: addDays(weekDate, 1),
			actual_start_time: '15:00',
			is_cancelled: false,
			spans_future_occurrences: false,
		};

		const error = unwrapError(await studentDb.from('agenda_event_deviations').insert(insertRow).select('id'));
		expect(error.message).toContain('row-level security');
	});

	it('student cannot insert deviation to cancel their own lesson', async () => {
		const studentDb = await createClientAs(TestUsers.STUDENT_009);

		const eventId = await getAgendaEventIdForClass();
		const evRow = requireAgendaEventTime(
			unwrap(await dbNoRLS.from('agenda_events').select('id, start_time').eq('id', eventId).single()),
		);
		const weekDate = nextMonday();
		const startTime = evRow.start_time.substring(0, 5);
		const insertRow: AgendaEventDeviationInsert = {
			event_id: eventId,
			original_date: weekDate,
			original_start_time: startTime,
			actual_date: weekDate,
			actual_start_time: startTime,
			is_cancelled: true,
			reason: 'Ziek',
			spans_future_occurrences: false,
		};

		const error = unwrapError(await studentDb.from('agenda_event_deviations').insert(insertRow).select('id'));
		expect(error.message).toContain('row-level security');
	});

	it('student cannot update existing deviation', async () => {
		const teacherDb = await createClientAs(TestUsers.TEACHER_ALICE);
		const studentDb = await createClientAs(TestUsers.STUDENT_009);

		const eventId = await getAgendaEventIdForClass();
		const evRow = requireAgendaEventTime(
			unwrap(await dbNoRLS.from('agenda_events').select('id, start_time').eq('id', eventId).single()),
		);
		const weekDate = nextMonday();
		const startTime = evRow.start_time.substring(0, 5);
		const insertRow: AgendaEventDeviationInsert = {
			event_id: eventId,
			original_date: weekDate,
			original_start_time: startTime,
			actual_date: weekDate,
			actual_start_time: '16:00',
			is_cancelled: false,
			spans_future_occurrences: false,
		};

		const [inserted] = unwrap(await teacherDb.from('agenda_event_deviations').insert(insertRow).select('id'));

		const updateResult = await studentDb
			.from('agenda_event_deviations')
			.update({ actual_start_time: '17:00' })
			.eq('id', inserted.id)
			.select('id');

		expect(updateResult.error).toBeNull();
		expect(updateResult.data ?? []).toHaveLength(0);

		await teacherDb.from('agenda_event_deviations').delete().eq('id', inserted.id);
	});

	it('student cannot delete existing deviation', async () => {
		const teacherDb = await createClientAs(TestUsers.TEACHER_ALICE);
		const studentDb = await createClientAs(TestUsers.STUDENT_009);

		const eventId = await getAgendaEventIdForClass();
		const evRow = requireAgendaEventTime(
			unwrap(await dbNoRLS.from('agenda_events').select('id, start_time').eq('id', eventId).single()),
		);
		const weekDate = nextMonday();
		const startTime = evRow.start_time.substring(0, 5);
		const insertRow: AgendaEventDeviationInsert = {
			event_id: eventId,
			original_date: weekDate,
			original_start_time: startTime,
			actual_date: weekDate,
			actual_start_time: '16:30',
			is_cancelled: false,
			spans_future_occurrences: false,
		};

		const [inserted] = unwrap(await teacherDb.from('agenda_event_deviations').insert(insertRow).select('id'));

		const deleteResult = await studentDb.from('agenda_event_deviations').delete().eq('id', inserted.id);

		expect(deleteResult.error).toBeNull();

		const { data: stillExists } = await dbNoRLS.from('agenda_event_deviations').select('id').eq('id', inserted.id);
		expect(stillExists ?? []).toHaveLength(1);

		await teacherDb.from('agenda_event_deviations').delete().eq('id', inserted.id);
	});
});

describe('Staff/admin CAN manage deviations for any scheduled class', () => {
	it('staff can insert deviation for any scheduled class', async () => {
		const staffDb = await createClientAs(TestUsers.STAFF_ONE);

		const eventId = await getAgendaEventIdForClass();
		const evRow = requireAgendaEventTime(
			unwrap(await dbNoRLS.from('agenda_events').select('id, start_time').eq('id', eventId).single()),
		);
		const weekDate = nextMonday();
		const startTime = evRow.start_time.substring(0, 5);
		const insertRow: AgendaEventDeviationInsert = {
			event_id: eventId,
			original_date: weekDate,
			original_start_time: startTime,
			actual_date: addDays(weekDate, 2),
			actual_start_time: '14:00',
			is_cancelled: false,
			spans_future_occurrences: false,
		};

		const [inserted] = unwrap(await staffDb.from('agenda_event_deviations').insert(insertRow).select('id'));
		expect(inserted.id).toBeDefined();

		await staffDb.from('agenda_event_deviations').delete().eq('id', inserted.id);
	});

	it('admin can update deviation created by teacher', async () => {
		const teacherDb = await createClientAs(TestUsers.TEACHER_ALICE);
		const adminDb = await createClientAs(TestUsers.ADMIN_ONE);

		const eventId = await getAgendaEventIdForClass();
		const evRow = requireAgendaEventTime(
			unwrap(await dbNoRLS.from('agenda_events').select('id, start_time').eq('id', eventId).single()),
		);
		const weekDate = nextMonday();
		const startTime = evRow.start_time.substring(0, 5);
		const insertRow: AgendaEventDeviationInsert = {
			event_id: eventId,
			original_date: weekDate,
			original_start_time: startTime,
			actual_date: weekDate,
			actual_start_time: '16:00',
			is_cancelled: false,
			spans_future_occurrences: false,
		};

		const [inserted] = unwrap(await teacherDb.from('agenda_event_deviations').insert(insertRow).select('id'));

		const [updated] = unwrap(
			await adminDb
				.from('agenda_event_deviations')
				.update({ reason: 'Admin wijziging' })
				.eq('id', inserted.id)
				.select('reason'),
		);

		expect(updated.reason).toBe('Admin wijziging');

		await adminDb.from('agenda_event_deviations').delete().eq('id', inserted.id);
	});

	it('site_admin can delete any deviation', async () => {
		const teacherDb = await createClientAs(TestUsers.TEACHER_ALICE);
		const siteAdminDb = await createClientAs(TestUsers.SITE_ADMIN);

		const eventId = await getAgendaEventIdForClass();
		const evRow = requireAgendaEventTime(
			unwrap(await dbNoRLS.from('agenda_events').select('id, start_time').eq('id', eventId).single()),
		);
		const weekDate = nextMonday();
		const startTime = evRow.start_time.substring(0, 5);
		const insertRow: AgendaEventDeviationInsert = {
			event_id: eventId,
			original_date: weekDate,
			original_start_time: startTime,
			actual_date: weekDate,
			actual_start_time: '17:30',
			is_cancelled: false,
			spans_future_occurrences: false,
		};

		const [inserted] = unwrap(await teacherDb.from('agenda_event_deviations').insert(insertRow).select('id'));

		unwrap(await siteAdminDb.from('agenda_event_deviations').delete().eq('id', inserted.id));

		const { data: remaining } = await dbNoRLS.from('agenda_event_deviations').select('id').eq('id', inserted.id);
		expect(remaining ?? []).toHaveLength(0);
	});
});

describe('agenda_event_deviations RPCs require authorization', () => {
	it('unprivileged user (student) cannot shift recurring deviation that belongs to another teacher', async () => {
		const staffDb = await createClientAs(TestUsers.STAFF_ONE);
		const studentDb = await createClientAs(TestUsers.STUDENT_001);

		const eventId = await getAgendaEventIdForClass();
		const evRow = requireAgendaEventTime(
			unwrap(await dbNoRLS.from('agenda_events').select('id, start_time').eq('id', eventId).single()),
		);
		const weekDate = nextMonday();
		const startTime = evRow.start_time.substring(0, 5);
		const actualDate = addDays(weekDate, 1);
		const insertRow: AgendaEventDeviationInsert = {
			event_id: eventId,
			original_date: weekDate,
			original_start_time: startTime,
			actual_date: actualDate,
			actual_start_time: startTime,
			is_cancelled: false,
			spans_future_occurrences: true,
		};

		const [inserted] = unwrap(await staffDb.from('agenda_event_deviations').insert(insertRow).select('id'));

		const shiftResult = await studentDb.rpc('shift_recurring_deviation_to_next_week', {
			p_deviation_id: inserted.id,
		});

		const deviationIdsToDelete = [inserted.id, shiftResult.data].filter((id): id is string => id != null);
		await Promise.all(
			deviationIdsToDelete.map((id) => staffDb.from('agenda_event_deviations').delete().eq('id', id)),
		);

		const error = unwrapError(shiftResult);
		expect(error.message).toContain('Permission denied');
	});

	it('unprivileged user (student) cannot end recurring deviation that belongs to another teacher', async () => {
		const staffDb = await createClientAs(TestUsers.STAFF_ONE);
		const studentDb = await createClientAs(TestUsers.STUDENT_001);

		const eventId = await getAgendaEventIdForClass();
		const evRow = requireAgendaEventTime(
			unwrap(await dbNoRLS.from('agenda_events').select('id, start_time').eq('id', eventId).single()),
		);
		const weekDate = nextMonday();
		const startTime = evRow.start_time.substring(0, 5);
		const actualDate = addDays(weekDate, 1);
		const insertRow: AgendaEventDeviationInsert = {
			event_id: eventId,
			original_date: weekDate,
			original_start_time: startTime,
			actual_date: actualDate,
			actual_start_time: startTime,
			is_cancelled: false,
			spans_future_occurrences: true,
		};

		const [inserted] = unwrap(await staffDb.from('agenda_event_deviations').insert(insertRow).select('id'));

		const endResult = await studentDb.rpc('end_recurring_deviation_from_week', {
			p_deviation_id: inserted.id,
			p_week_date: weekDate,
		});

		await staffDb.from('agenda_event_deviations').delete().eq('id', inserted.id);

		const error = unwrapError(endResult);
		expect(error.message).toContain('Permission denied');
	});

	it("unprivileged user (student) cannot call ensure_week_shows_original_slot for another teacher's event", async () => {
		const studentDb = await createClientAs(TestUsers.STUDENT_001);
		const eventId = await getAgendaEventIdForClass();
		const weekDate = nextMonday();

		const error = unwrapError(
			await studentDb.rpc('ensure_week_shows_original_slot', {
				p_event_id: eventId,
				p_week_date: weekDate,
				p_scope: 'only_this',
			}),
		);
		expect(error.message).toContain('Permission denied');
	});

	it('teacher CAN call ensure_week_shows_original_slot for their own event', async () => {
		const teacherDb = await createClientAs(TestUsers.TEACHER_ALICE);
		const eventId = await getAgendaEventIdForClass();
		const weekDate = nextMonday();

		const result = await teacherDb.rpc('ensure_week_shows_original_slot', {
			p_event_id: eventId,
			p_week_date: weekDate,
			p_scope: 'only_this',
		});

		expect(result.error).toBeNull();
	});
});
