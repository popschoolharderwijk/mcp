import type { SupabaseClient } from '@supabase/supabase-js';
import { assertDashboardQueriesOk, DashboardLoadError } from '@/lib/dashboard/dashboardLoadErrorHelpers';
import { mapStudentDashboardQueryResults, type StudentDashboardData } from '@/lib/dashboard/studentDashboardHelpers';
import type { SignupRequestStatus } from '@/lib/signup-requests/signupRequestStatuses';
import { fetchStudentAgreementsWithRelations } from '@/lib/students/fetchStudentAgreements';
import { unwrapRelation } from '@/lib/supabase/unwrapRelationHelpers';
import type { LessonAgreementWithTeacher } from '@/types/lesson-agreements';

async function loadStudentAgreements(studentUserId: string): Promise<LessonAgreementWithTeacher[]> {
	try {
		return await fetchStudentAgreementsWithRelations(studentUserId);
	} catch (error) {
		const message = error instanceof Error ? error.message : 'Unknown error';
		throw new DashboardLoadError(`agreements: ${message}`);
	}
}

async function loadLatestActiveTrialSignupStatus(
	supabase: SupabaseClient,
	studentUserId: string,
): Promise<SignupRequestStatus | null> {
	const trialRes = await supabase
		.from('trial_lessons')
		.select('id, lesson_signup_requests(status)')
		.eq('student_user_id', studentUserId)
		.is('cancelled_at', null)
		.order('scheduled_date', { ascending: false })
		.limit(1)
		.maybeSingle();

	assertDashboardQueriesOk([{ label: 'latest trial', error: trialRes.error }]);

	return (
		unwrapRelation(
			trialRes.data?.lesson_signup_requests as
				| { status: SignupRequestStatus }
				| { status: SignupRequestStatus }[]
				| null
				| undefined,
		)?.status ?? null
	);
}

export async function fetchStudentDashboardData(
	supabase: SupabaseClient,
	studentUserId: string,
): Promise<StudentDashboardData> {
	const [agreements, signupStatus] = await Promise.all([
		loadStudentAgreements(studentUserId),
		loadLatestActiveTrialSignupStatus(supabase, studentUserId),
	]);

	return mapStudentDashboardQueryResults({
		agreements,
		latestTrial: signupStatus ? { signup_status: signupStatus } : null,
	});
}
