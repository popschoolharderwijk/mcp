import { describe, expect, it } from 'bun:test';
import {
	buildTrialNotificationMails,
	buildTrialNotificationRecipient,
	buildTrialTeacherName,
} from '../../../supabase/functions/schedule-trial-lesson/sendTrialNotificationsHelpers';

describe('buildTrialNotificationRecipient', () => {
	it('prefers parent email when available', () => {
		expect(buildTrialNotificationRecipient('Parent@Example.com', 'Student@Example.com')).toBe('parent@example.com');
	});

	it('falls back to student email', () => {
		expect(buildTrialNotificationRecipient(null, 'Student@Example.com')).toBe('student@example.com');
	});
});

describe('buildTrialTeacherName', () => {
	it('returns docent fallback when name is empty', () => {
		expect(buildTrialTeacherName(null, null)).toBe('docent');
		expect(buildTrialTeacherName('  ', '  ')).toBe('docent');
	});
});

describe('buildTrialNotificationMails', () => {
	it('wires destinations and formats time, teacher name, and email case', () => {
		const mails = buildTrialNotificationMails({
			studentFirstName: 'Jan',
			studentLastName: 'Leerling',
			studentEmail: 'jan@example.com',
			parentEmail: 'ouder@example.com',
			teacherFirstName: 'Anna',
			teacherLastName: 'Docent',
			teacherEmail: 'Anna@School.nl',
			lessonTypeName: 'Piano',
			scheduledDate: '2026-09-01',
			scheduledStartTime: '15:30:00',
			durationMinutes: 45,
			roomLabel: 'Studio',
		});

		expect(mails.studentTo).toBe('ouder@example.com');
		expect(mails.teacherTo).toBe('anna@school.nl');
		expect(mails.sharedVars.tijd).toBe('15:30');
		expect(mails.sharedVars.docent_naam).toBe('Anna Docent');
		expect(mails.sharedVars.lokaal).toBe('Studio');
	});

	it('omits teacher destination when teacher email is missing', () => {
		expect(
			buildTrialNotificationMails({
				studentFirstName: 'Jan',
				studentLastName: 'Leerling',
				studentEmail: 'jan@example.com',
				parentEmail: null,
				teacherFirstName: null,
				teacherLastName: null,
				teacherEmail: null,
				lessonTypeName: 'Piano',
				scheduledDate: '2026-09-01',
				scheduledStartTime: '15:30:00',
				durationMinutes: 45,
				roomLabel: 'Lokaal onbekend',
			}).teacherTo,
		).toBeNull();
	});
});
