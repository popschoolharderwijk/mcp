import { WizardStep } from '@/components/agreements/WizardStepIndicator';
import { supabase } from '@/integrations/supabase/client';
import { mapRawAgreementToTableRow, type RawAgreementRow } from '@/lib/agreements/mapAgreementTableRow';
import type { AgreementTableRow, LessonFrequency } from '@/types/lesson-agreements';
import type { User } from '@/types/users';

type SelectedLessonTypeSnapshot = { duration_minutes: number; frequency: LessonFrequency };

type AgreementProfile = Pick<User, 'first_name' | 'last_name' | 'avatar_url' | 'email'> & {
	date_of_birth?: string | null;
};

async function fetchTeacherAgreementProfile(teacherUserId: string): Promise<AgreementProfile | null> {
	const { data: profile } = await supabase
		.from('profiles')
		.select('first_name, last_name, email, avatar_url')
		.eq('user_id', teacherUserId)
		.maybeSingle();
	if (profile) return profile;

	const { data: assigned } = await supabase
		.from('assigned_teacher_display')
		.select('first_name, last_name, email, avatar_url')
		.eq('user_id', teacherUserId)
		.maybeSingle();
	if (!assigned) return null;
	return {
		first_name: assigned.first_name ?? '',
		last_name: assigned.last_name ?? '',
		email: assigned.email ?? '',
		avatar_url: assigned.avatar_url,
	};
}

export async function fetchAgreementProfiles(
	teacherUserId: string | undefined,
	studentUserId: string,
): Promise<Map<string, AgreementProfile>> {
	const [teacherProfile, studentProfile] = await Promise.all([
		teacherUserId ? fetchTeacherAgreementProfile(teacherUserId) : Promise.resolve(null),
		supabase
			.from('profiles')
			.select('first_name, last_name, email, avatar_url, date_of_birth')
			.eq('user_id', studentUserId)
			.maybeSingle()
			.then((result) => result.data),
	]);

	const profileMap = new Map<string, AgreementProfile>();
	if (teacherUserId && teacherProfile) {
		profileMap.set(teacherUserId, teacherProfile);
	}
	if (studentProfile) {
		profileMap.set(studentUserId, studentProfile);
	}
	return profileMap;
}

export function mapLoadedAgreementRow(
	data: RawAgreementRow,
	profileMap: Map<string, AgreementProfile>,
): AgreementTableRow {
	return mapRawAgreementToTableRow(data, profileMap);
}

export function getTeacherUserIdFromJoin(classes: RawAgreementRow['scheduled_classes']): string | undefined {
	const cls = Array.isArray(classes) ? classes[0] : classes;
	return cls?.teacher_user_id;
}

/** Used by useTeachers to skip loading on early wizard steps. */
export function shouldLoadTeachers(step: WizardStep, lessonTypeId: string | null): lessonTypeId is string {
	return (step === WizardStep.TeacherSlot || step === WizardStep.Confirm) && lessonTypeId !== null;
}

export function shouldLoadTeacherSlots(
	step: WizardStep,
	teacherUserId: string | null,
	lessonTypeId: string | null,
	startDate: string,
	endDate: string,
	selectedLessonType: SelectedLessonTypeSnapshot | undefined,
): selectedLessonType is SelectedLessonTypeSnapshot {
	return (
		step === WizardStep.TeacherSlot &&
		teacherUserId !== null &&
		lessonTypeId !== null &&
		startDate !== '' &&
		endDate !== '' &&
		selectedLessonType !== undefined
	);
}
