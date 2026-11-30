import { DetailField, DetailFields } from '@/components/ui/detail-field';
import type { AgreementBillingPreview } from '@/hooks/useAgreementBillingPreview';
import { formatAgreementCents } from '@/lib/students/lessonAgreementDialogHelpers';
import {
	resolveLessonAgreementPreviewRenderKind,
	resolveLessonAgreementPreviewViewState,
} from '@/lib/students/lessonAgreementPreviewHelpers';

interface LessonAgreementPreviewBlockProps {
	loading: boolean;
	error: string | null;
	preview: AgreementBillingPreview | null;
}

function LessonAgreementPreviewContent({ preview }: { preview: AgreementBillingPreview }) {
	const tariffLabel = preview.tariff === 'youth' ? 'Jongeren tarief' : 'Volwassenen tarief';

	return (
		<DetailFields columns={1} className="sm:grid-cols-2">
			<DetailField label="Schooljaar" valueClassName="font-medium">
				{preview.schoolYearLabel}
			</DetailField>
			<DetailField label="Tarief" valueClassName="font-medium">
				{tariffLabel} — {formatAgreementCents(preview.pricePerLessonCents)} per les
			</DetailField>
			<DetailField label="Lessen dit jaar" valueClassName="font-medium">
				{preview.lessonsCount}
			</DetailField>
			<DetailField label="Jaarbedrag" valueClassName="font-medium">
				{formatAgreementCents(preview.yearlyCents)}
			</DetailField>
			<DetailField
				className="sm:col-span-2"
				label={preview.monthlyBillingCaption}
				valueClassName="font-semibold text-base"
			>
				{formatAgreementCents(preview.monthlyCents)}
			</DetailField>
		</DetailFields>
	);
}

function LessonAgreementPreviewState({
	viewState,
	error,
	preview,
}: {
	viewState: ReturnType<typeof resolveLessonAgreementPreviewViewState>;
	error: string | null;
	preview: AgreementBillingPreview | null;
}) {
	const renderKind = resolveLessonAgreementPreviewRenderKind(viewState, preview);
	if (renderKind === 'loading') return <p className="text-sm text-muted-foreground">Berekenen…</p>;
	if (renderKind === 'error') return <p className="text-sm text-destructive">{error}</p>;
	if (renderKind === 'content') return <LessonAgreementPreviewContent preview={preview as AgreementBillingPreview} />;
	return null;
}

export function LessonAgreementPreviewBlock({ loading, error, preview }: LessonAgreementPreviewBlockProps) {
	const viewState = resolveLessonAgreementPreviewViewState(loading, error, preview);

	return (
		<div className="rounded-md border bg-muted/30 p-4">
			<p className="text-sm font-medium text-muted-foreground mb-3">Betaalpreview</p>
			<LessonAgreementPreviewState viewState={viewState} error={error} preview={preview} />
		</div>
	);
}
