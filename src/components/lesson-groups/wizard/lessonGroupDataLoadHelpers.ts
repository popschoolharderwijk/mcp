import type { NavigateFunction } from 'react-router-dom';
import { toast } from 'sonner';
import type {
	LessonFormOpt,
	LessonFormOptionSnapshot,
	LessonTypeOpt,
	TeacherOpt,
} from '@/components/lesson-groups/wizard/lessonGroupWizardTypes';
import { supabase } from '@/integrations/supabase/client';
import { getSlotStatuses, type SlotWithStatus } from '@/lib/agreementSlots';
import { formatDateToDb, now } from '@/lib/date/date-format';
import { fetchLinkedLessonForms } from '@/lib/lesson-forms/linkedLessonFormsHelpers';
import { OCCUPYING_CLASS_STATUSES } from '@/lib/lesson-groups/lessonGroupsMappers';
import { buildTeacherOptsFromActives, filterRowsInDateRange } from '@/lib/teachers/teacherOptHelpers';
import type { LessonFrequency } from '@/types/lesson-agreements';

export async function fetchClassLessonTypes(): Promise<LessonTypeOpt[]> {
	const { data } = await supabase
		.from('lesson_types')
		.select('id, name, icon, color')
		.eq('is_active', true)
		.order('name');
	return data ?? [];
}

export async function fetchLessonFormsForLessonType(lessonTypeId: string): Promise<LessonFormOpt[]> {
	return fetchLinkedLessonForms(supabase, lessonTypeId);
}

export async function fetchLessonFormOptions(lessonFormId: string): Promise<LessonFormOptionSnapshot[]> {
	const { data } = await supabase
		.from('lesson_form_options')
		.select('id, lesson_form_id, duration_minutes, frequency, price_youth_cents, price_adult_cents')
		.eq('lesson_form_id', lessonFormId)
		.order('duration_minutes');
	return data ?? [];
}

export interface LessonGroupEditInitial {
	lessonTypeId: string;
	lessonFormId: string;
	lessonFormOptionId: string;
	durationMinutes: number;
	frequency: LessonFrequency;
	priceYouthCents: number;
	priceAdultCents: number;
	startDate: string;
	endDate: string;
	teacherUserId: string;
	slot: SlotWithStatus;
	roomId: string | null;
	memberIds: string[];
}

function buildLessonGroupEditInitial(
	data: {
		lesson_type_id: string;
		lesson_form_id: string;
		lesson_form_option_id: string;
		duration_minutes: number;
		frequency: LessonFrequency;
		price_youth_cents: number;
		price_adult_cents: number;
		start_date: string;
		end_date: string | null;
		teacher_user_id: string;
		day_of_week: number;
		start_time: string;
		room_id: string | null;
	},
	members: { student_user_id: string }[],
	defaultEndDate: string,
): LessonGroupEditInitial {
	return {
		lessonTypeId: data.lesson_type_id,
		lessonFormId: data.lesson_form_id,
		lessonFormOptionId: data.lesson_form_option_id,
		durationMinutes: data.duration_minutes,
		frequency: data.frequency,
		priceYouthCents: data.price_youth_cents,
		priceAdultCents: data.price_adult_cents,
		startDate: data.start_date,
		endDate: data.end_date ?? defaultEndDate,
		teacherUserId: data.teacher_user_id,
		slot: {
			day_of_week: data.day_of_week,
			start_time: data.start_time,
			end_time: data.start_time,
			status: 'free',
			occupiedOccurrences: 0,
			totalOccurrences: 0,
		},
		roomId: data.room_id,
		memberIds: members.map((member) => member.student_user_id),
	};
}

export async function fetchLessonGroupForEdit(
	id: string,
	defaultEndDate: string,
	navigate: NavigateFunction,
): Promise<LessonGroupEditInitial | null> {
	const { data, error } = await supabase.from('scheduled_classes').select('*').eq('id', id).single();
	if (error || !data) {
		toast.error('Klas niet gevonden');
		navigate('/lesson-groups');
		return null;
	}
	const { data: members } = await supabase
		.from('lesson_agreements')
		.select('student_user_id, end_date')
		.eq('scheduled_class_id', id);
	const today = formatDateToDb(now());
	const openMembers = (members ?? []).filter((member) => !member.end_date || member.end_date >= today);
	return buildLessonGroupEditInitial(data, openMembers, defaultEndDate);
}

export async function fetchLessonGroupTeachers(lessonTypeId: string): Promise<TeacherOpt[]> {
	const { data: tlt } = await supabase
		.from('teacher_lesson_types')
		.select('teacher_user_id')
		.eq('lesson_type_id', lessonTypeId);
	const ids = (tlt ?? []).map((row) => row.teacher_user_id);
	if (!ids.length) return [];

	const [{ data: actives }, { data: profiles }] = await Promise.all([
		supabase.from('teachers').select('user_id').in('user_id', ids).eq('is_active', true),
		supabase.from('profiles').select('user_id, first_name, last_name, email, avatar_url').in('user_id', ids),
	]);
	return buildTeacherOptsFromActives(actives ?? [], profiles ?? []) as TeacherOpt[];
}

function mapClassBookings(
	classes: {
		id: string;
		day_of_week: number;
		start_time: string;
		start_date: string;
		end_date: string | null;
		duration_minutes: number;
		frequency: LessonFrequency;
	}[],
	startDate: string,
	endDate: string,
	isEditMode: boolean,
	classId: string | undefined,
): {
	day_of_week: number;
	start_time: string;
	start_date: string;
	end_date: string | null;
	duration_minutes: number;
	frequency: LessonFrequency;
}[] {
	const inRange = filterRowsInDateRange(classes, startDate, endDate);
	return inRange
		.filter((scheduledClass) => !(isEditMode && scheduledClass.id === classId))
		.map((scheduledClass) => ({
			day_of_week: scheduledClass.day_of_week,
			start_time: scheduledClass.start_time,
			start_date: scheduledClass.start_date,
			end_date: scheduledClass.end_date,
			duration_minutes: scheduledClass.duration_minutes,
			frequency: scheduledClass.frequency,
		}));
}

interface FetchTeacherSlotsParams {
	teacherUserId: string;
	startDate: string;
	endDate: string;
	durationMinutes: number;
	frequency: LessonFrequency;
	isEditMode: boolean;
	groupId: string | undefined;
}

export async function fetchLessonGroupTeacherSlots(params: FetchTeacherSlotsParams): Promise<SlotWithStatus[]> {
	const [avail, classes] = await Promise.all([
		supabase
			.from('teacher_availability')
			.select('day_of_week, start_time, end_time')
			.eq('teacher_user_id', params.teacherUserId),
		supabase
			.from('scheduled_classes')
			.select('id, day_of_week, start_time, start_date, end_date, duration_minutes, frequency')
			.eq('teacher_user_id', params.teacherUserId)
			.in('class_status', OCCUPYING_CLASS_STATUSES)
			.lte('start_date', params.endDate),
	]);

	const existing = mapClassBookings(
		classes.data ?? [],
		params.startDate,
		params.endDate,
		params.isEditMode,
		params.groupId,
	);

	return getSlotStatuses(
		new Date(params.startDate),
		new Date(params.endDate),
		avail.data ?? [],
		existing,
		params.durationMinutes,
		params.frequency,
	);
}
