import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { loadTeacherAvailabilityRoomLabel } from '../_shared/email/mailRoomLabel.ts';
import { sendTemplateEmail } from '../_shared/email/sendTemplateEmail.ts';
import { buildTrialNotificationMails } from './sendTrialNotificationsHelpers.ts';
import type { Body } from './types.ts';

type TrialNotificationArgs = {
	studentFirstName: string;
	studentLastName: string;
	studentEmail: string;
	parentEmail: string | null;
	lessonTypeName: string;
	teacherUserId: string;
};

type TeacherProfileRow = {
	first_name: string | null;
	last_name: string | null;
	email: string | null;
};

function teacherFieldsFromProfile(profile: TeacherProfileRow | null) {
	if (!profile) {
		return { teacherFirstName: null, teacherLastName: null, teacherEmail: null };
	}
	return {
		teacherFirstName: profile.first_name,
		teacherLastName: profile.last_name,
		teacherEmail: profile.email,
	};
}

async function loadTrialNotificationMails(admin: SupabaseClient, body: Body, args: TrialNotificationArgs) {
	const dayOfWeek = new Date(`${body.scheduled_date}T12:00:00`).getDay();
	const [profileResult, roomLabel] = await Promise.all([
		admin.from('profiles').select('email, first_name, last_name').eq('user_id', args.teacherUserId).maybeSingle(),
		loadTeacherAvailabilityRoomLabel(admin, args.teacherUserId, dayOfWeek, body.scheduled_start_time),
	]);

	return buildTrialNotificationMails({
		studentFirstName: args.studentFirstName,
		studentLastName: args.studentLastName,
		studentEmail: args.studentEmail,
		parentEmail: args.parentEmail,
		...teacherFieldsFromProfile(profileResult.data ?? null),
		lessonTypeName: args.lessonTypeName,
		scheduledDate: body.scheduled_date,
		scheduledStartTime: body.scheduled_start_time,
		durationMinutes: body.duration_minutes,
		roomLabel,
	});
}

async function dispatchTrialNotificationMails(
	mails: ReturnType<typeof buildTrialNotificationMails>,
	origin: string | null,
) {
	await sendTemplateEmail({
		event_key: 'trial_scheduled',
		to: mails.studentTo,
		vars: mails.sharedVars,
		origin,
	});
	if (!mails.teacherTo) return;
	await sendTemplateEmail({
		event_key: 'trial_scheduled_teacher',
		to: mails.teacherTo,
		vars: mails.sharedVars,
		origin,
	});
}

export async function sendTrialNotifications(
	admin: SupabaseClient,
	req: Request,
	body: Body,
	args: TrialNotificationArgs,
): Promise<void> {
	const mails = await loadTrialNotificationMails(admin, body, args);
	await dispatchTrialNotificationMails(mails, req.headers.get('Origin'));
}
