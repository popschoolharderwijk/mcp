import type { NavigateFunction } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import {
	buildAgreementWizardUrl,
	type SignupRequestRowBase,
	shouldSkipAgreementWizard,
} from '@/lib/signup-requests/signupRequestsPageHelpers';

async function resolveCurrentUserId(): Promise<string | null> {
	const { data } = await supabase.auth.getUser();
	return data.user?.id ?? null;
}

/** Keep the open dialog row in sync after a quiet/full reload, or clear it when gone. */
export function resolveSelectedSignupRequestAfterRows<T extends { id: string }>(
	prev: T | null,
	nextRows: readonly T[],
): T | null {
	if (!prev) return null;
	return nextRows.find((row) => row.id === prev.id) ?? null;
}

interface ApproveSignupInvokeResult {
	student_user_id?: string;
	error?: string;
}

function resolveApproveSignupError(
	invokeError: { message?: string } | null,
	data: ApproveSignupInvokeResult | null | undefined,
): string | null {
	if (invokeError) {
		return invokeError.message ?? 'Fout bij verwerken';
	}
	if (data?.error) {
		return data.error;
	}
	return null;
}

interface ProcessSignupRequestParams {
	row: SignupRequestRowBase;
	navigate: NavigateFunction;
	reload: () => void;
	returnTo?: '/signup-requests' | '/trial-lessons';
}

export async function processSignupRequest(params: ProcessSignupRequestParams): Promise<void> {
	const { data, error } = await supabase.functions.invoke('approve-signup-request', {
		body: { request_id: params.row.id },
	});

	const approveError = resolveApproveSignupError(error, data as ApproveSignupInvokeResult | null);
	if (approveError) {
		toast.error(approveError);
		return;
	}

	if (shouldSkipAgreementWizard(params.row.is_group_lesson, params.row.lesson_group_id)) {
		toast.success('Aanmelding verwerkt');
		params.reload();
		return;
	}

	const studentUserId = (data as ApproveSignupInvokeResult)?.student_user_id;
	if (!studentUserId) {
		toast.error('Fout bij verwerken');
		return;
	}

	params.navigate(
		buildAgreementWizardUrl({
			requestId: params.row.id,
			studentUserId,
			lessonTypeId: params.row.lesson_type_id,
			lessonTypeOptionId: params.row.lesson_type_option_id,
			returnTo: params.returnTo,
		}),
	);
}

export async function deleteSignupRequest(row: SignupRequestRowBase): Promise<void> {
	const { error } = await supabase.from('lesson_signup_requests').delete().eq('id', row.id);
	if (error) {
		toast.error('Kon aanmelding niet verwijderen');
		throw error;
	}
	toast.success('Aanmelding verwijderd');
}

export async function rejectSignupRequest(row: SignupRequestRowBase): Promise<void> {
	// Given trials cannot be cancelled; reject the signup without touching cancelled_at.
	if (row.trial_id != null && row.trial_cancelled_at == null && row.trial_given_at == null) {
		const { error: cancelError } = await supabase
			.from('trial_lessons')
			.update({ cancelled_at: new Date().toISOString() })
			.eq('id', row.trial_id);
		if (cancelError) {
			toast.error('Kon gekoppelde proefles niet annuleren');
			throw cancelError;
		}
	}

	const processedBy = await resolveCurrentUserId();
	const { error } = await supabase
		.from('lesson_signup_requests')
		.update({
			status: 'rejected',
			processed_at: new Date().toISOString(),
			processed_by: processedBy,
		})
		.eq('id', row.id);
	if (error) {
		toast.error('Kon aanmelding niet afwijzen');
		throw error;
	}
	toast.success('Aanmelding afgewezen');
}

export async function cancelSignupTrial(row: SignupRequestRowBase): Promise<void> {
	if (!row.trial_id) {
		toast.error('Geen actieve proefles gevonden');
		return;
	}
	const { error } = await supabase
		.from('trial_lessons')
		.update({ cancelled_at: new Date().toISOString() })
		.eq('id', row.trial_id);
	if (error) {
		toast.error('Kon proefles niet annuleren');
		throw error;
	}
	toast.success('Proefles geannuleerd');
}

export async function markSignupTrialGiven(row: SignupRequestRowBase): Promise<void> {
	if (!row.trial_id) {
		toast.error('Geen actieve proefles gevonden');
		return;
	}
	const { error } = await supabase
		.from('trial_lessons')
		.update({ given_at: new Date().toISOString() })
		.eq('id', row.trial_id);
	if (error) {
		toast.error('Kon proefles niet markeren als gegeven');
		throw error;
	}
	toast.success('Proefles gemarkeerd als gegeven');
}

export async function unmarkSignupTrialGiven(row: SignupRequestRowBase): Promise<void> {
	if (!row.trial_id) {
		toast.error('Geen actieve proefles gevonden');
		return;
	}
	const { error } = await supabase.from('trial_lessons').update({ given_at: null }).eq('id', row.trial_id);
	if (error) {
		toast.error('Kon proefles niet herstellen');
		throw error;
	}
	toast.success('Proefles niet meer als gegeven gemarkeerd');
}
