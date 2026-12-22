/**
 * RLS tests for agenda_events SELECT policy.
 *
 * Visibility rules:
 * - Participants can see events they participate in
 * - Privileged users (site_admin, admin, staff) can see all events
 * - Non-participants cannot see events they don't participate in
 *
 * Seed data (deterministic):
 * - "Projectoverleg" event: teacher-alice + student-012
 * - "Lesoverleg" event: teacher-eve + student-001
 * - "Vergadering" event: site-admin, admin-one, staff-one (no students)
 * - Various other privileged-only events
 */

import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAs, createClientBypassRLS } from '../../db';
import { unwrap } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { fixtures } from '../fixtures';
import { AGENDA_EVENTS, SCHEDULED_CLASSES } from '../seed-data-constants';
import { TestUsers } from '../test-users';

let initialState: DatabaseState;
const { setupState, verifyState } = setupDatabaseStateVerification();

beforeAll(async () => {
	initialState = await setupState();
});

afterAll(async () => {
	await verifyState(initialState);
});

const dbNoRLS = createClientBypassRLS();

describe('agenda_events SELECT RLS', () => {
	it('participant can see event they participate in (student-001 in Lesoverleg)', async () => {
		const studentDb = await createClientAs(TestUsers.STUDENT_001);
		const studentUserId = fixtures.requireUserId(TestUsers.STUDENT_001);

		// student-001 participates in "Lesoverleg" event per seeds/test.sql
		const participantEvents = unwrap(
			await dbNoRLS.from('agenda_participants').select('event_id').eq('user_id', studentUserId),
		);

		expect(participantEvents).toHaveLength(AGENDA_EVENTS.STUDENT_001_PARTICIPATIONS);

		const eventId = participantEvents[0].event_id;

		const events = unwrap(await studentDb.from('agenda_events').select('id').eq('id', eventId));

		expect(events).toHaveLength(1);
		expect(events[0].id).toBe(eventId);
	});

	it('participant can see event they participate in (student-012 in Projectoverleg)', async () => {
		const studentDb = await createClientAs(TestUsers.STUDENT_012);
		const studentUserId = fixtures.requireUserId(TestUsers.STUDENT_012);

		// student-012 participates in "Wekelijks overleg" + 2 scheduled_class events per seeds/test.sql
		const participantEvents = unwrap(
			await dbNoRLS.from('agenda_participants').select('event_id').eq('user_id', studentUserId),
		);

		expect(participantEvents).toHaveLength(AGENDA_EVENTS.STUDENT_012_PARTICIPATIONS);

		const eventId = participantEvents[0].event_id;

		const events = unwrap(await studentDb.from('agenda_events').select('id').eq('id', eventId));

		expect(events).toHaveLength(1);
		expect(events[0].id).toBe(eventId);
	});

	it('non-participant student cannot see events they do not participate in', async () => {
		const studentDb = await createClientAs(TestUsers.STUDENT_002);
		const studentUserId = fixtures.requireUserId(TestUsers.STUDENT_002);

		const allManualEvents = unwrap(await dbNoRLS.from('agenda_events').select('id').eq('source_type', 'manual'));
		const studentParticipations = unwrap(
			await dbNoRLS.from('agenda_participants').select('event_id').eq('user_id', studentUserId),
		);

		const participatingEventIds = new Set(studentParticipations.map((p) => p.event_id));
		const nonParticipatingManual = allManualEvents.filter((e) => !participatingEventIds.has(e.id));

		expect(nonParticipatingManual).toHaveLength(AGENDA_EVENTS.NON_PARTICIPATING_MANUAL_FOR_STUDENT_002);

		// Pick one event student cannot see
		const nonParticipatingEventId = nonParticipatingManual[0].id;

		const events = unwrap(await studentDb.from('agenda_events').select('id').eq('id', nonParticipatingEventId));

		expect(events).toHaveLength(0);
	});

	it('privileged user (staff) can see all events', async () => {
		const staffDb = await createClientAs(TestUsers.STAFF_ONE);

		const allEvents = unwrap(await dbNoRLS.from('agenda_events').select('id'));
		const staffEvents = unwrap(await staffDb.from('agenda_events').select('id'));

		expect(staffEvents).toHaveLength(allEvents.length);
	});

	it('privileged user (admin) can see all events', async () => {
		const adminDb = await createClientAs(TestUsers.ADMIN_ONE);
		const allEvents = unwrap(await dbNoRLS.from('agenda_events').select('id'));
		const adminEvents = unwrap(await adminDb.from('agenda_events').select('id'));

		expect(adminEvents).toHaveLength(allEvents.length);
	});

	it('privileged user (site_admin) can see all events', async () => {
		const siteAdminDb = await createClientAs(TestUsers.SITE_ADMIN);
		const allEvents = unwrap(await dbNoRLS.from('agenda_events').select('id'));
		const siteAdminEvents = unwrap(await siteAdminDb.from('agenda_events').select('id'));

		expect(siteAdminEvents).toHaveLength(allEvents.length);
	});

	it('teacher can see their own scheduled_class-backed events', async () => {
		const teacherDb = await createClientAs(TestUsers.TEACHER_ALICE);
		const teacherUserId = fixtures.requireUserId(TestUsers.TEACHER_ALICE);

		// Verify teacher-alice has scheduled_class events (created from classes)
		const teacherLessonEvents = unwrap(
			await dbNoRLS
				.from('agenda_events')
				.select('id')
				.eq('source_type', 'scheduled_class')
				.eq('owner_user_id', teacherUserId),
		);

		expect(teacherLessonEvents).toHaveLength(SCHEDULED_CLASSES.TEACHER_ALICE_AGENDA);

		// Teacher should be able to see their lesson events
		const events = unwrap(
			await teacherDb
				.from('agenda_events')
				.select('id, owner_user_id, source_type')
				.eq('source_type', 'scheduled_class')
				.eq('owner_user_id', teacherUserId),
		);

		expect(events).toHaveLength(SCHEDULED_CLASSES.TEACHER_ALICE_AGENDA);
	});

	it('student can see scheduled_class events where they are participant', async () => {
		// Use STUDENT_009 - seated on Gitaar classes with Teacher Alice and Teacher Frank
		const studentDb = await createClientAs(TestUsers.STUDENT_009);
		const studentUserId = fixtures.requireUserId(TestUsers.STUDENT_009);

		const classEvents = unwrap(
			await dbNoRLS.from('agenda_events').select('id').eq('source_type', 'scheduled_class'),
		);
		const participations = unwrap(
			await dbNoRLS.from('agenda_participants').select('event_id').eq('user_id', studentUserId),
		);
		const participatingIds = new Set(participations.map((row) => row.event_id));
		const expectedIds = classEvents
			.map((row) => row.id)
			.filter((id) => participatingIds.has(id))
			.sort();

		const events = unwrap(await studentDb.from('agenda_events').select('id').eq('source_type', 'scheduled_class'));

		expect(events.map((row) => row.id).sort()).toEqual(expectedIds);
	});

	it('owner can see their own events even without being a participant', async () => {
		// Test that the SELECT policy allows owner_user_id = auth.uid()
		const teacherDb = await createClientAs(TestUsers.TEACHER_ALICE);
		const teacherUserId = fixtures.requireUserId(TestUsers.TEACHER_ALICE);

		// Get events where teacher is owner (scheduled_class and other owned events)
		const ownedEvents = unwrap(
			await teacherDb.from('agenda_events').select('id, owner_user_id').eq('owner_user_id', teacherUserId),
		);

		expect(ownedEvents).toHaveLength(AGENDA_EVENTS.TEACHER_ALICE_OWNED);
		expect(ownedEvents.every((e) => e.owner_user_id === teacherUserId)).toBe(true);
	});
});
