export function buildTrialNotificationRecipient(parentEmail: string | null, studentEmail: string): string {
	return (parentEmail || studentEmail).toLowerCase();
}

function buildTrialSharedVars(args: {
	studentFirstName: string;
	studentLastName: string;
	teacherName: string;
	lessonTypeName: string;
	scheduledDate: string;
	scheduledStartTime: string;
	durationMinutes: number;
	roomLabel: string;
}) {
	return {
		leerling_naam: `${args.studentFirstName} ${args.studentLastName}`.trim(),
		docent_naam: args.teacherName,
		les_type: args.lessonTypeName,
		datum: args.scheduledDate,
		tijd: args.scheduledStartTime.slice(0, 5),
		duur: String(args.durationMinutes),
		lokaal: args.roomLabel,
	};
}

export function buildTrialTeacherName(firstName: string | null, lastName: string | null): string {
	const teacherName = `${firstName ?? ''} ${lastName ?? ''}`.trim();
	return teacherName.length > 0 ? teacherName : 'docent';
}

export function buildTrialNotificationMails(input: {
	studentFirstName: string;
	studentLastName: string;
	studentEmail: string;
	parentEmail: string | null;
	teacherFirstName: string | null;
	teacherLastName: string | null;
	teacherEmail: string | null | undefined;
	lessonTypeName: string;
	scheduledDate: string;
	scheduledStartTime: string;
	durationMinutes: number;
	roomLabel: string;
}) {
	const sharedVars = buildTrialSharedVars({
		studentFirstName: input.studentFirstName,
		studentLastName: input.studentLastName,
		teacherName: buildTrialTeacherName(input.teacherFirstName, input.teacherLastName),
		lessonTypeName: input.lessonTypeName,
		scheduledDate: input.scheduledDate,
		scheduledStartTime: input.scheduledStartTime,
		durationMinutes: input.durationMinutes,
		roomLabel: input.roomLabel,
	});
	return {
		sharedVars,
		studentTo: buildTrialNotificationRecipient(input.parentEmail, input.studentEmail),
		teacherTo: input.teacherEmail ? input.teacherEmail.toLowerCase() : null,
	};
}
