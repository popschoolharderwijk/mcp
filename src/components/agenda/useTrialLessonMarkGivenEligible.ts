import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { SignupRequestStatus } from '@/lib/signup-requests/signupRequestStatuses';
import { unwrapRelation } from '@/lib/supabase/unwrapRelationHelpers';
import type { AgendaEventRow } from '@/types/agenda-events';

type SignupStatusJoin = { status: SignupRequestStatus } | { status: SignupRequestStatus }[] | null | undefined;

type TrialLessonMarkGivenRow = {
	given_at: string | null;
	cancelled_at: string | null;
	lesson_signup_requests: SignupStatusJoin;
};

/** Active trial that may be marked given: not cancelled/given, signup still trial_scheduled. */
export function isTrialLessonMarkGivenEligible(data: TrialLessonMarkGivenRow | null): boolean {
	if (data == null || data.cancelled_at != null || data.given_at != null) return false;
	return unwrapRelation(data.lesson_signup_requests)?.status === 'trial_scheduled';
}

/** Load trial + parent signup; eligible when active, not yet given, and signup is trial_scheduled. */
export function useTrialLessonMarkGivenEligible(event: AgendaEventRow | null | undefined): boolean {
	const [eligible, setEligible] = useState(false);

	useEffect(() => {
		if (event?.source_type !== 'trial_lesson' || !event.source_id) {
			setEligible(false);
			return;
		}
		const trialId = event.source_id;
		let cancelled = false;
		void supabase
			.from('trial_lessons')
			.select('given_at, cancelled_at, lesson_signup_requests(status)')
			.eq('id', trialId)
			.maybeSingle()
			.then(({ data }) => {
				if (!cancelled) setEligible(isTrialLessonMarkGivenEligible(data));
			});
		return () => {
			cancelled = true;
		};
	}, [event?.source_type, event?.source_id]);

	return eligible;
}
