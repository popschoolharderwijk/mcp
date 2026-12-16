import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
	agreementRoomNameFromJoin,
	resolveAgreementRoomLabel,
	UNKNOWN_ROOM_LABEL,
} from '../../../../src/lib/email/sendAgreementCreatedMailsHelpers.ts';

/** Resolves the room label for a teacher slot from `teacher_availability`. */
export async function loadTeacherAvailabilityRoomLabel(
	admin: SupabaseClient,
	teacherUserId: string,
	dayOfWeek: number,
	lessonStart: string,
): Promise<string> {
	const { data, error } = await admin
		.from('teacher_availability')
		.select('start_time, end_time, rooms(name)')
		.eq('teacher_user_id', teacherUserId)
		.eq('day_of_week', dayOfWeek);

	if (error || !data) {
		if (error) console.error('mail: lokaal niet geladen', error);
		return UNKNOWN_ROOM_LABEL;
	}

	return resolveAgreementRoomLabel(
		data.map((row) => ({
			start_time: row.start_time,
			end_time: row.end_time,
			room_name: agreementRoomNameFromJoin(row.rooms),
		})),
		lessonStart,
	);
}
