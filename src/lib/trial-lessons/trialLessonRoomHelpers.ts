import { agreementRoomNameFromJoin, resolveAgreementRoomLabel } from '@/lib/email/sendAgreementCreatedMailsHelpers';

export type TeacherAvailabilityRoomRow = {
	teacher_user_id: string;
	day_of_week: number;
	start_time: string;
	end_time: string;
	rooms: { name: string } | { name: string }[] | null;
};

function dayOfWeekFromScheduledDate(scheduledDate: string): number {
	return new Date(`${scheduledDate}T12:00:00`).getDay();
}

export function groupAvailabilityByTeacher(
	rows: TeacherAvailabilityRoomRow[],
): Map<string, TeacherAvailabilityRoomRow[]> {
	const map = new Map<string, TeacherAvailabilityRoomRow[]>();
	for (const row of rows) {
		const list = map.get(row.teacher_user_id) ?? [];
		list.push(row);
		map.set(row.teacher_user_id, list);
	}
	return map;
}

export function resolveTrialRoomName(
	trial: { teacher_user_id: string; scheduled_date: string; scheduled_start_time: string },
	availabilityByTeacher: Map<string, TeacherAvailabilityRoomRow[]>,
): string {
	const dayOfWeek = dayOfWeekFromScheduledDate(trial.scheduled_date);
	const slots = (availabilityByTeacher.get(trial.teacher_user_id) ?? [])
		.filter((row) => row.day_of_week === dayOfWeek)
		.map((row) => ({
			start_time: row.start_time,
			end_time: row.end_time,
			room_name: agreementRoomNameFromJoin(row.rooms),
		}));
	return resolveAgreementRoomLabel(slots, trial.scheduled_start_time);
}
