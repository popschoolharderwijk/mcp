import { createClientBypassRLS } from '../db';
import type { LessonSignupRequestInsert, TrialLessonInsert } from '../types';
import { unwrap } from '../utils';
import { fixtures } from './fixtures';

const CLEANUP_SENTINEL_ID = '00000000-0000-0000-0000-000000000000';

type TempTrialInsertOptions = {
	studentUserId: string;
	teacherUserId: string;
	lessonTypeId: string;
	cancelled_at?: string | null;
	signup_status?: 'trial_scheduled' | 'agreement_requested' | 'agreement_declined';
	emailPrefix?: string;
	scheduled_date?: string;
	scheduled_start_time?: string;
	duration_minutes?: number;
};

/** Shared insert/cleanup for temporary trial_lessons rows in RLS tests. */
export function createTempTrialKit() {
	const dbNoRLS = createClientBypassRLS();
	const tempTrialIds: string[] = [];
	const tempSignupIds: string[] = [];
	let tempSignupCounter = 0;

	async function insertTempTrial(options: TempTrialInsertOptions): Promise<string> {
		tempSignupCounter += 1;
		const emailPrefix = options.emailPrefix ?? 'temp-trial';
		const lessonType = fixtures.allLessonTypes.find((row) => row.id === options.lessonTypeId);
		if (!lessonType) {
			throw new Error(`Lesson type not found: ${options.lessonTypeId}`);
		}
		const signupPayload: LessonSignupRequestInsert = {
			first_name: 'Temp',
			last_name: 'Trial',
			email: `${emailPrefix}-${tempSignupCounter}@student-001.test.nl`,
			date_of_birth: '2010-05-01',
			lesson_type_id: options.lessonTypeId,
			lesson_form_id: fixtures.requireDefaultLessonFormId(lessonType.name),
			status: options.signup_status ?? 'trial_scheduled',
		};
		const [signup] = unwrap(await dbNoRLS.from('lesson_signup_requests').insert(signupPayload).select('id'));
		tempSignupIds.push(signup.id);

		const trialPayload: TrialLessonInsert = {
			signup_request_id: signup.id,
			student_user_id: options.studentUserId,
			teacher_user_id: options.teacherUserId,
			lesson_type_id: options.lessonTypeId,
			lesson_form_id: fixtures.requireDefaultLessonFormId(lessonType.name),
			scheduled_date: options.scheduled_date ?? '2031-01-10',
			scheduled_start_time: options.scheduled_start_time ?? '10:00:00',
			duration_minutes: options.duration_minutes ?? 30,
			cancelled_at: options.cancelled_at ?? null,
		};
		const [created] = unwrap(await dbNoRLS.from('trial_lessons').insert(trialPayload).select('id'));
		tempTrialIds.push(created.id);
		return created.id;
	}

	async function cancelTempTrial(trialId: string, cancelledAt: string): Promise<void> {
		unwrap(
			await dbNoRLS.from('trial_lessons').update({ cancelled_at: cancelledAt }).eq('id', trialId).select('id'),
		);
	}

	async function cleanupTempTrials(): Promise<void> {
		unwrap(
			await dbNoRLS
				.from('trial_lessons')
				.delete()
				.in('id', [CLEANUP_SENTINEL_ID, ...tempTrialIds])
				.select('id'),
		);
		tempTrialIds.length = 0;
		unwrap(
			await dbNoRLS
				.from('lesson_signup_requests')
				.delete()
				.in('id', [CLEANUP_SENTINEL_ID, ...tempSignupIds])
				.select('id'),
		);
		tempSignupIds.length = 0;
	}

	return { dbNoRLS, insertTempTrial, cancelTempTrial, cleanupTempTrials };
}
