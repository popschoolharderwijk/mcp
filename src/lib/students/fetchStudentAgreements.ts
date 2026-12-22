import { supabase } from '@/integrations/supabase/client';
import { AGREEMENT_CLASS_SELECT, flattenAgreementClassJoin } from '@/lib/agreements/flattenAgreementClassJoin';
import { fetchLessonTypesByIds } from '@/lib/lesson-types/fetchLessonTypesByIds';
import { fetchTeacherProfilesByUserIds } from '@/lib/profiles/fetchTeacherProfilesByUserIds';
import { type AgreementRow, mapAgreementRow } from '@/lib/students/fetchStudentAgreementsMappers';
import type { LessonAgreementWithTeacher } from '@/types/lesson-agreements';

export async function fetchStudentAgreementsWithRelations(
	studentUserId: string,
): Promise<LessonAgreementWithTeacher[]> {
	const { data, error } = await supabase
		.from('lesson_agreements')
		.select(AGREEMENT_CLASS_SELECT)
		.eq('student_user_id', studentUserId);

	if (error) {
		throw error;
	}

	const rows = (data ?? []).map((row) => flattenAgreementClassJoin(row)) as unknown as AgreementRow[];
	rows.sort((a, b) => a.day_of_week - b.day_of_week || a.start_time.localeCompare(b.start_time));
	const teacherIds = Array.from(new Set(rows.map((r) => r.teacher_user_id)));
	const lessonTypeIds = Array.from(new Set(rows.map((r) => r.lesson_type_id)));

	const [teacherById, lessonTypeById] = await Promise.all([
		fetchTeacherProfilesByUserIds(teacherIds),
		fetchLessonTypesByIds(lessonTypeIds),
	]);

	return rows.map((row) => mapAgreementRow(row, teacherById, lessonTypeById));
}
