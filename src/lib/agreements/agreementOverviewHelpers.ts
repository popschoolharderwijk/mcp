import { formatDbDateToUi } from '@/lib/date/date-format';
import { frequencyLabels } from '@/lib/frequencies';
import type { LessonFrequency } from '@/types/lesson-agreements';

export const CANCEL_AGREEMENT_FALLBACK = 'Kon overeenkomst niet opzeggen';

type CancelAgreementResult =
	| {
			ok: true;
			cancellation_effective_date: string;
			stripeUpdated: boolean;
	  }
	| { ok: false; message: string };

export function resolveCancelAgreementInvokeResult(
	data: {
		ok?: boolean;
		error?: string;
		cancellation_effective_date?: string;
		stripeUpdated?: boolean;
	} | null,
	invokeErrorMessage: string | null,
): CancelAgreementResult {
	if (invokeErrorMessage) {
		return { ok: false, message: invokeErrorMessage };
	}
	if (typeof data?.error === 'string') {
		return { ok: false, message: data.error };
	}
	if (!data?.ok || typeof data.cancellation_effective_date !== 'string') {
		return { ok: false, message: CANCEL_AGREEMENT_FALLBACK };
	}
	return {
		ok: true,
		cancellation_effective_date: data.cancellation_effective_date,
		stripeUpdated: Boolean(data.stripeUpdated),
	};
}

/** Inclusive start–end period label; open-ended (null/empty end) reads as ongoing from start. */
export function formatAgreementPeriodLabel(startDate: string, endDate: string | null): string {
	const startLabel = startDate ? formatDbDateToUi(startDate) : '-';
	if (!endDate?.trim()) {
		return startDate ? `Doorlopend vanaf ${startLabel}` : startLabel;
	}
	return `${startLabel} t/m ${formatDbDateToUi(endDate)}`;
}

/** Status line after privileged cancellation. */
export function formatAgreementCancellationLabel(cancellationEffectiveDate: string | null | undefined): string | null {
	if (!cancellationEffectiveDate?.trim()) return null;
	return `Opgezegd per ${formatDbDateToUi(cancellationEffectiveDate)}`;
}

function isLessonFrequency(value: string): value is LessonFrequency {
	return value in frequencyLabels;
}

/** Lesson type name with duration and frequency label, or "-" when any part is missing. */
export function formatAgreementLessonTypeLabel(input: {
	name: string | null | undefined;
	durationMinutes: number | null | undefined;
	frequency: string | null | undefined;
}): string {
	const name = input.name?.trim();
	const frequencyLabel =
		input.frequency && isLessonFrequency(input.frequency) ? frequencyLabels[input.frequency] : null;
	if (!name || input.durationMinutes == null || !frequencyLabel) return '-';
	return `${name} · ${input.durationMinutes} min · ${frequencyLabel}`;
}
