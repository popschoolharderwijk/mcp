export interface TeacherStatisticsAgreement {
	student_user_id: string;
	scheduled_classes: { max_participants?: number } | { max_participants?: number }[] | null;
}

export interface TeacherStatistics {
	studentCount: number;
	lessonsPerWeek: number;
	groupLessons: number;
	upcomingLessons: number;
}

function classMaxParticipants(classes: TeacherStatisticsAgreement['scheduled_classes']): number {
	if (Array.isArray(classes)) {
		return classes[0]?.max_participants ?? 1;
	}
	return classes?.max_participants ?? 1;
}

export function computeTeacherStatistics(agreements: TeacherStatisticsAgreement[]): TeacherStatistics {
	const uniqueStudents = new Set(agreements.map((agreement) => agreement.student_user_id));
	const groupLessonCount = agreements.filter(
		(agreement) => classMaxParticipants(agreement.scheduled_classes) > 2,
	).length;

	return {
		studentCount: uniqueStudents.size,
		lessonsPerWeek: agreements.length,
		groupLessons: groupLessonCount,
		upcomingLessons: agreements.length,
	};
}
