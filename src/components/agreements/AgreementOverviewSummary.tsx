import type { ReactNode } from 'react';
import { formatLessonPrice } from '@/components/agreements/confirmStepHelpers';
import { DetailField, DetailFields } from '@/components/ui/detail-field';
import { UserDisplay, UserDisplayStatic } from '@/components/ui/user-display';
import type { UserOptional } from '@/types/users';

type AgreementOverviewSummaryProps = {
	student: UserOptional;
	/** Interactive peek when true (requires PersonProfileProvider). */
	studentInteractive?: boolean;
	lessonTypeLabel: string;
	lessonTypeActions?: ReactNode;
	pricePerLessonEuros: number | null | undefined;
	ageTariffLabel: string;
	periodLabel: string;
	periodActions?: ReactNode;
	/** Optional teacher/slot block (e.g. LessonScheduleSummary). */
	schedule?: ReactNode;
};

/** Read-only agreement fields shared by agreement detail and the public `/pay` page. */
export function AgreementOverviewSummary({
	student,
	studentInteractive = false,
	lessonTypeLabel,
	lessonTypeActions,
	pricePerLessonEuros,
	ageTariffLabel,
	periodLabel,
	periodActions,
	schedule,
}: AgreementOverviewSummaryProps) {
	return (
		<div className="rounded-lg border px-4">
			<DetailFields columns={1} divided>
				<DetailField label="Leerling">
					{studentInteractive ? (
						<UserDisplay kind="student" profile={student} showEmail />
					) : (
						<UserDisplayStatic profile={student} showEmail />
					)}
				</DetailField>
				<DetailField label="Lestype" actions={lessonTypeActions}>
					{lessonTypeLabel}
				</DetailField>
				<DetailField label="Prijs">
					<span className="inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
						<span>{formatLessonPrice(pricePerLessonEuros)}</span>
						<span className="text-xs text-muted-foreground">{ageTariffLabel}</span>
					</span>
				</DetailField>
				<DetailField label="Periode" actions={periodActions}>
					{periodLabel}
				</DetailField>
				{schedule}
			</DetailFields>
		</div>
	);
}
