/**
 * Frontend commitment / cancellation date helpers.
 * Math lives in edge commitmentHelpers (mirrors private SQL compute_*).
 */

import { formatDbDateToUi } from '@/lib/date/date-format';
import { APP_SETTINGS_BOOTSTRAP } from '@/lib/settings/appSettingsDefaults';
import {
	computeCancellationEffectiveDate,
	computeCommitmentEnd,
} from '../../../supabase/functions/_shared/billing/commitmentHelpers.ts';

export { computeCancellationEffectiveDate, computeCommitmentEnd };

/** Period step: start required; empty end (open-ended) allowed; filled end must be ≥ start and ≥ commitment. */
export function isWizardPeriodStepValid(
	startDate: string,
	endDate: string,
	minCommitmentMonths: number = APP_SETTINGS_BOOTSTRAP.agreements.min_commitment_months,
): boolean {
	if (!startDate.trim()) return false;
	const trimmedEnd = endDate.trim();
	if (!trimmedEnd) return true;
	if (trimmedEnd < startDate) return false;
	return trimmedEnd >= computeCommitmentEnd(startDate, minCommitmentMonths);
}

function endDateBeforeCommitmentMessage(commitmentEnd: string): string {
	return `De einddatum mag niet vóór het einde van de minimale looptijd liggen (${formatDbDateToUi(commitmentEnd)}).`;
}

export function resolveWizardPeriodEndFeedback(
	startDate: string,
	endDate: string,
	minCommitmentMonths: number = APP_SETTINGS_BOOTSTRAP.agreements.min_commitment_months,
	commitmentEnd?: string | null,
): { tone: 'error' | 'muted'; message: string } {
	const trimmedStart = startDate.trim();
	const trimmedEnd = endDate.trim();
	const floor = commitmentEnd ?? (trimmedStart ? computeCommitmentEnd(trimmedStart, minCommitmentMonths) : null);
	const filled = Boolean(trimmedStart && trimmedEnd);
	const invalid = filled && floor != null && (trimmedEnd < trimmedStart || trimmedEnd < floor);

	if (invalid && floor) {
		return {
			tone: 'error',
			message: endDateBeforeCommitmentMessage(floor),
		};
	}
	return { tone: 'muted', message: 'Leeg = doorlopend tot opzegging.' };
}
