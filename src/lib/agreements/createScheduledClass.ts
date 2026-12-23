import { supabase } from '@/integrations/supabase/client';
import { peakOverlappingClassSeats } from '@/lib/classes/classSeatHelpers';
import { formatDateToDb, now } from '@/lib/date/date-format';

type CreateScheduledClassInput = {
	lessonTypeId: string;
	lessonFormId: string;
	lessonFormOptionId: string;
	teacherUserId: string;
	dayOfWeek: number;
	startTime: string;
	startDate: string;
	endDate: string | null;
	roomId: string | null;
};

export async function loadOpenClassSeatRanges(
	classId: string,
): Promise<Array<{ id: string; start_date: string; end_date: string | null }>> {
	const today = formatDateToDb(now());
	const { data } = await supabase
		.from('lesson_agreements')
		.select('id, start_date, end_date')
		.eq('scheduled_class_id', classId);
	return (data ?? []).filter((row) => !row.end_date || row.end_date >= today);
}

export async function createScheduledClass(
	input: CreateScheduledClassInput,
): Promise<{ id: string } | { error: string }> {
	const { data, error } = await supabase
		.from('scheduled_classes')
		.insert({
			lesson_type_id: input.lessonTypeId,
			lesson_form_id: input.lessonFormId,
			lesson_form_option_id: input.lessonFormOptionId,
			teacher_user_id: input.teacherUserId,
			day_of_week: input.dayOfWeek,
			start_time: input.startTime,
			start_date: input.startDate,
			end_date: input.endDate,
			room_id: input.roomId,
			duration_minutes: 30,
			frequency: 'weekly',
			price_youth_cents: 0,
			price_adult_cents: 0,
			empty_class_policy: 'close',
			min_participants: 1,
			max_participants: 1,
			class_status: 'forming',
		})
		.select('id, min_participants')
		.single();

	if (error || !data) {
		return { error: error?.message ?? 'Klas kon niet worden aangemaakt' };
	}
	return { id: data.id };
}

export async function activateClassIfReady(classId: string): Promise<boolean> {
	const { data: cls } = await supabase
		.from('scheduled_classes')
		.select('id, min_participants, class_status, start_date')
		.eq('id', classId)
		.maybeSingle();
	if (!cls || cls.class_status === 'closed') return false;
	if (cls.class_status === 'active') return true;

	const seats = peakOverlappingClassSeats(await loadOpenClassSeatRanges(classId));
	if (seats < cls.min_participants) return false;

	const { error } = await supabase.from('scheduled_classes').update({ class_status: 'active' }).eq('id', classId);
	return !error;
}

export async function insertAgreementOnClass(params: {
	studentUserId: string;
	scheduledClassId: string;
	lessonTypeId: string;
	lessonFormOptionId: string;
	startDate: string;
	endDate: string | null;
	signupSource: string;
}): Promise<{ id: string } | { error: string }> {
	const { data: cls, error: classError } = await supabase
		.from('scheduled_classes')
		.select('lesson_form_option_id, price_youth_cents, price_adult_cents, lesson_type_id')
		.eq('id', params.scheduledClassId)
		.single();
	if (classError || !cls) {
		return { error: classError?.message ?? 'Klas niet gevonden' };
	}

	const { data, error } = await supabase
		.from('lesson_agreements')
		.insert({
			student_user_id: params.studentUserId,
			scheduled_class_id: params.scheduledClassId,
			lesson_type_id: cls.lesson_type_id,
			lesson_form_option_id: cls.lesson_form_option_id,
			price_youth_cents: cls.price_youth_cents,
			price_adult_cents: cls.price_adult_cents,
			start_date: params.startDate,
			end_date: params.endDate,
			is_active: true,
			signup_source: params.signupSource,
		})
		.select('id')
		.single();

	if (error || !data) {
		return { error: error?.message ?? 'Overeenkomst kon niet worden aangemaakt' };
	}
	return { id: data.id };
}
