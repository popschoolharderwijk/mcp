import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import type { SignupRequestStatus } from '@/lib/signup-requests/signupRequestStatuses';
import { unwrapRelation } from '@/lib/supabase/unwrapRelationHelpers';
import { type EnrichedTrialLessonStudent, enrichTrialLessons } from '@/lib/trial-lessons/enrichTrialLessons';
import {
	applyTrialCancelToList,
	applyTrialDecisionToList,
	resolveLatestTrial,
	resolveTrialDecisionSuccessToast,
	type TrialDecision,
	type TrialDecisionOrCancel,
} from '@/lib/trial-lessons/myTrialHelpers';

export type MyTrialRow = EnrichedTrialLessonStudent & {
	signup_status: SignupRequestStatus;
	student_decision_at: string | null;
};

type SignupDecisionJoin =
	| { status: SignupRequestStatus; student_decision_at: string | null }
	| { status: SignupRequestStatus; student_decision_at: string | null }[]
	| null
	| undefined;

function toMyTrialRow(trial: EnrichedTrialLessonStudent, join: SignupDecisionJoin): MyTrialRow {
	const signup = unwrapRelation(join) ?? { status: 'pending' as const, student_decision_at: null };
	return {
		...trial,
		signup_status: signup.status,
		student_decision_at: signup.student_decision_at,
	};
}

function applyTrialActionToList(prev: MyTrialRow[], trialId: string, decision: TrialDecisionOrCancel): MyTrialRow[] {
	if (decision === 'cancel') return applyTrialCancelToList(prev, trialId);
	return applyTrialDecisionToList(prev, trialId, decision);
}

export function useMyTrialPage(userId: string | undefined) {
	const [trials, setTrials] = useState<MyTrialRow[]>([]);
	const [loading, setLoading] = useState(true);
	const [busyId, setBusyId] = useState<string | null>(null);

	useEffect(() => {
		if (!userId) return;
		let cancelled = false;

		void (async () => {
			setLoading(true);
			const { data } = await supabase
				.from('trial_lessons')
				.select('*, lesson_signup_requests(status, student_decision_at)')
				.eq('student_user_id', userId)
				.is('cancelled_at', null)
				.order('scheduled_date', { ascending: false });
			if (cancelled) return;
			const list = data ?? [];
			const enriched = (await enrichTrialLessons(list)) as EnrichedTrialLessonStudent[];
			setTrials(enriched.map((trial, index) => toMyTrialRow(trial, list[index]?.lesson_signup_requests)));
			setLoading(false);
		})();

		return () => {
			cancelled = true;
		};
	}, [userId]);

	const submitDecision = useCallback(async (trialId: string, decision: TrialDecisionOrCancel) => {
		setBusyId(trialId);
		const { error } = await supabase.rpc('submit_trial_decision', {
			p_trial_id: trialId,
			p_decision: decision,
		});
		setBusyId(null);
		if (error) {
			toast.error(error.message);
			throw error;
		}
		toast.success(resolveTrialDecisionSuccessToast(decision));
		setTrials((prev) => applyTrialActionToList(prev, trialId, decision));
	}, []);

	const decide = useCallback(
		async (trialId: string, decision: TrialDecision) => {
			try {
				await submitDecision(trialId, decision);
			} catch {
				// Error toast already shown by submitDecision.
			}
		},
		[submitDecision],
	);

	const cancel = useCallback(
		async (trialId: string) => {
			await submitDecision(trialId, 'cancel');
		},
		[submitDecision],
	);

	const latest = resolveLatestTrial(trials);

	return { loading, latest, busyId, decide, cancel };
}
