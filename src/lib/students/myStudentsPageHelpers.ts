import type { LessonTypeDisplayFields } from '@/types/lesson-agreements';
import type { PaginatedStudentsResponseRaw, StudentWithAgreements } from '@/types/students';
import { flattenStudentWithAgreements } from '@/types/students';

interface MyStudentsLoadParams {
	limit: number;
	offset: number;
	search: string | null;
}

export function buildMyStudentsLoadParams(
	currentPage: number,
	rowsPerPage: number,
	search: string,
): MyStudentsLoadParams {
	return {
		limit: rowsPerPage,
		offset: (currentPage - 1) * rowsPerPage,
		search: search || null,
	};
}

export function mapMyStudentsPaginatedResponse(data: unknown): {
	students: StudentWithAgreements[];
	totalCount: number;
} {
	const result = data as PaginatedStudentsResponseRaw;
	return {
		students: (result.data ?? []).map(flattenStudentWithAgreements),
		totalCount: result.total_count ?? 0,
	};
}

/** Unique lesson types from a student's agreements (for badge list cells). */
export function collectMyStudentLessonTypes(student: StudentWithAgreements): LessonTypeDisplayFields[] {
	const types = new Map<string, LessonTypeDisplayFields>();
	for (const agreement of student.agreements) {
		if (!agreement.lesson_type) continue;
		types.set(agreement.lesson_type.id, agreement.lesson_type);
	}
	return Array.from(types.values());
}
