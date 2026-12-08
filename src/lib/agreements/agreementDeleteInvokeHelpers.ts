export type DeleteAgreementResult = { ok: true } | { ok: false; message: string };

export const DELETE_AGREEMENT_FALLBACK = 'Kon overeenkomst niet verwijderen';

export function resolveDeleteAgreementInvokeResult(
	data: { ok?: boolean; error?: string } | null | undefined,
	invokeErrorMessage: string | null,
): DeleteAgreementResult {
	if (invokeErrorMessage) {
		return { ok: false, message: invokeErrorMessage };
	}
	if (!data?.ok) {
		return { ok: false, message: data?.error ?? DELETE_AGREEMENT_FALLBACK };
	}
	return { ok: true };
}
