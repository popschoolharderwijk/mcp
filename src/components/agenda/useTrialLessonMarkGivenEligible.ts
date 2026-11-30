import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { showTrialGivenButton } from '@/lib/trial-lessons/trialLessonsPageHelpers';
import type { AgendaEventRow } from '@/types/agenda-events';

/** Load trial status for agenda mark-given; only `scheduled` trials are eligible. */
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
			.select('status')
			.eq('id', trialId)
			.maybeSingle()
			.then(({ data }) => {
				if (!cancelled) setEligible(data?.status ? showTrialGivenButton(data.status) : false);
			});
		return () => {
			cancelled = true;
		};
	}, [event?.source_type, event?.source_id]);

	return eligible;
}
