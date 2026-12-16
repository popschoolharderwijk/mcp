import type { LessonTypeDisplayFields } from '@/types/lesson-agreements';
import type { StudentWithAgreements } from '@/types/students';

/** Unique lesson types from a student's agreements (for badge list cells). */
export function collectMyStudentLessonTypes(student: StudentWithAgreements): LessonTypeDisplayFields[] {
	const types = new Map<string, LessonTypeDisplayFields>();
	for (const agreement of student.agreements) {
		if (!agreement.lesson_type) continue;
		types.set(agreement.lesson_type.id, agreement.lesson_type);
	}
	return Array.from(types.values());
}
