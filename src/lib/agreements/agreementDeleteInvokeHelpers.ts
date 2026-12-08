export type DeleteAgreementResult = { ok: true; stripeUnlinked: boolean } | { ok: false; message: string };

export const DELETE_AGREEMENT_FALLBACK = 'Kon overeenkomst niet verwijderen';

export function resolveDeleteAgreementInvokeResult(
	data: { ok?: boolean; error?: string; stripeUnlinked?: boolean } | null | undefined,
	invokeErrorMessage: string | null,
): DeleteAgreementResult {
	if (invokeErrorMessage) {
		return { ok: false, message: invokeErrorMessage };
	}
	if (!data?.ok) {
		return { ok: false, message: data?.error ?? DELETE_AGREEMENT_FALLBACK };
	}
	return { ok: true, stripeUnlinked: Boolean(data.stripeUnlinked) };
}
