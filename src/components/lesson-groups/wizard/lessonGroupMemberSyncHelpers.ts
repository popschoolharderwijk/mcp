import type { SupabaseClient } from '@supabase/supabase-js';
import { computeGroupMemberSyncPlan } from '@/components/lesson-groups/wizard/lessonGroupMemberSyncPlan';
import { agreementEndDateForRemoval } from '@/components/lesson-groups/wizard/lessonGroupSaveHelpers';
import { insertAgreementOnClass } from '@/lib/agreements/createScheduledClass';
import { formatDateToDb, now } from '@/lib/date/date-format';

async function fetchOpenClassAgreements(
	supabase: SupabaseClient,
	classId: string,
): Promise<{ id: string; student_user_id: string; start_date: string }[]> {
	const today = formatDateToDb(now());
	const { data } = await supabase
		.from('lesson_agreements')
		.select('id, student_user_id, start_date, end_date')
		.eq('scheduled_class_id', classId);
	return (data ?? [])
		.filter((agreement) => !agreement.end_date || agreement.end_date >= today)
		.map((agreement) => ({
			id: agreement.id,
			student_user_id: agreement.student_user_id,
			start_date: agreement.start_date,
		}));
}

async function insertClassAgreements(
	classId: string,
	studentUserIds: string[],
	startDate: string,
	endDate: string | null,
	lessonTypeId: string,
	lessonFormOptionId: string,
): Promise<void> {
	for (const studentUserId of studentUserIds) {
		const inserted = await insertAgreementOnClass({
			studentUserId,
			scheduledClassId: classId,
			lessonTypeId,
			lessonFormOptionId,
			startDate,
			endDate,
			signupSource: 'staff',
		});
		if ('error' in inserted) throw new Error(inserted.error);
	}
}

async function endClassAgreements(
	supabase: SupabaseClient,
	agreements: { id: string; start_date: string }[],
): Promise<void> {
	const today = formatDateToDb(now());
	for (const agreement of agreements) {
		const { error } = await supabase
			.from('lesson_agreements')
			.update({
				end_date: agreementEndDateForRemoval(agreement.start_date, today),
				is_active: false,
			})
			.eq('id', agreement.id);
		if (error) throw error;
	}
}

export async function applyGroupMemberSync(
	supabase: SupabaseClient,
	classId: string,
	memberIds: string[],
	params: {
		startDate: string;
		endDate: string | null;
		lessonTypeId: string;
		lessonFormOptionId: string;
	},
): Promise<void> {
	const existing = await fetchOpenClassAgreements(supabase, classId);
	const { toAdd, toRemove } = computeGroupMemberSyncPlan(existing, memberIds);
	await insertClassAgreements(
		classId,
		toAdd,
		params.startDate,
		params.endDate,
		params.lessonTypeId,
		params.lessonFormOptionId,
	);
	await endClassAgreements(supabase, toRemove);
}
