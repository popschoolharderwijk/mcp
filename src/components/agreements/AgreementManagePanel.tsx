import { type ReactNode, useState } from 'react';
import { LuCalendarOff } from 'react-icons/lu';
import { toast } from 'sonner';
import { useAppSettingsContext } from '@/components/AppSettingsProvider';
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog';
import { type DangerZoneAction, DangerZoneCard } from '@/components/ui/danger-zone-card';
import { supabase } from '@/integrations/supabase/client';
import {
	DELETE_AGREEMENT_FALLBACK,
	type DeleteAgreementResult,
	resolveDeleteAgreementInvokeResult,
} from '@/lib/agreements/agreementDeleteInvokeHelpers';
import {
	CANCEL_AGREEMENT_FALLBACK,
	resolveCancelAgreementInvokeResult,
} from '@/lib/agreements/agreementOverviewHelpers';
import { computeCancellationEffectiveDate } from '@/lib/agreements/commitmentHelpers';
import { getInvokeErrorMessage } from '@/lib/auth/invokeError';
import { formatDateToDb, formatDbDateToUi, now } from '@/lib/date/date-format';
import { getDisplayName } from '@/lib/display-name';
import type { AgreementTableRow } from '@/types/lesson-agreements';

interface AgreementManagePanelProps {
	agreement: AgreementTableRow;
	canCancel: boolean;
	canDelete: boolean;
	onDeleted: () => void;
	onCancelled: () => void;
}

async function deleteAgreementWithStripeUnlink(lessonAgreementId: string): Promise<DeleteAgreementResult> {
	const { data, error } = await supabase.functions.invoke<{
		ok?: boolean;
		error?: string;
		stripeUnlinked?: boolean;
	}>('delete-agreement', {
		body: { lesson_agreement_id: lessonAgreementId },
	});

	const invokeErrorMessage = error
		? await getInvokeErrorMessage(error, { fallback: DELETE_AGREEMENT_FALLBACK })
		: null;
	return resolveDeleteAgreementInvokeResult(data, invokeErrorMessage);
}

function reportAgreementDeleteOutcome(result: DeleteAgreementResult): void {
	if (result.ok === false) {
		toast.error('Fout bij verwijderen overeenkomst', { description: result.message });
		return;
	}
	toast.success(
		result.stripeUnlinked ? 'Overeenkomst en Stripe koppeling zijn verwijderd' : 'Overeenkomst verwijderd',
	);
}

async function confirmCancelAgreement(agreementId: string): Promise<string> {
	const { data, error } = await supabase.functions.invoke<{
		ok?: boolean;
		error?: string;
		cancellation_effective_date?: string;
		stripeUpdated?: boolean;
	}>('cancel-agreement', {
		body: { lesson_agreement_id: agreementId },
	});
	const invokeErrorMessage = error
		? await getInvokeErrorMessage(error, { fallback: CANCEL_AGREEMENT_FALLBACK })
		: null;
	const result = resolveCancelAgreementInvokeResult(data, invokeErrorMessage);
	if (result.ok === false) {
		toast.error('Fout bij opzeggen', { description: result.message });
		throw new Error(result.message);
	}
	return result.cancellation_effective_date;
}

function resolveCancelPreviewEffectiveDate(
	agreement: AgreementTableRow,
	noticeDays: number,
	schoolYear: { start_month: number; end_month: number },
): string | null {
	if (agreement.commitment_end == null) return null;
	return computeCancellationEffectiveDate({
		today: formatDateToDb(now()),
		commitmentEnd: agreement.commitment_end,
		noticeDays,
		schoolYear,
		existingEndDate: agreement.end_date,
	});
}

function cancelAgreementDialogDescription(previewEffectiveDate: string | null, noticeDays: number): ReactNode {
	if (!previewEffectiveDate) {
		return (
			<>
				De overeenkomst krijgt een einddatum op basis van minimale verbintenis, opzegtermijn ({noticeDays}{' '}
				dagen) en schooljaareinde. Tot die datum blijft lesgeld verschuldigd.
			</>
		);
	}

	return (
		<>
			De overeenkomst stopt op <strong>{formatDbDateToUi(previewEffectiveDate)}</strong>. Tot die datum blijft
			lesgeld verschuldigd.
		</>
	);
}

function buildManageDangerActions(params: {
	canCancel: boolean;
	canDelete: boolean;
	onCancel: () => void;
	onDelete: () => void;
}): DangerZoneAction[] {
	const actions: DangerZoneAction[] = [];
	if (params.canCancel) {
		actions.push({
			title: 'Overeenkomst opzeggen',
			description: 'Zeg deze overeenkomst op, rekening houdend met opzegtermijn en minimale verbintenis tijd.',
			label: 'Opzeggen',
			onAction: params.onCancel,
			variant: 'destructive',
			icon: LuCalendarOff,
		});
	}
	if (params.canDelete) {
		actions.push({
			title: 'Overeenkomst verwijderen',
			description: 'Verwijder deze overeenkomst permanent, inclusief gekoppelde Stripe-facturering.',
			label: 'Verwijderen',
			onAction: params.onDelete,
			variant: 'destructiveOutline',
		});
	}
	return actions;
}

export function AgreementManagePanel({
	agreement,
	canCancel,
	canDelete,
	onDeleted,
	onCancelled,
}: AgreementManagePanelProps) {
	const { settings } = useAppSettingsContext();
	const [cancelOpen, setCancelOpen] = useState(false);
	const [deleteOpen, setDeleteOpen] = useState(false);
	const studentName = getDisplayName(agreement.student);
	const noticeDays = settings.agreements.cancellation_notice_days;
	const previewEffectiveDate = resolveCancelPreviewEffectiveDate(agreement, noticeDays, settings.school_year);
	const actions = buildManageDangerActions({
		canCancel,
		canDelete,
		onCancel: () => setCancelOpen(true),
		onDelete: () => setDeleteOpen(true),
	});

	if (actions.length === 0) return null;

	return (
		<>
			<DangerZoneCard actions={actions} />

			<ConfirmDeleteDialog
				open={cancelOpen}
				onOpenChange={setCancelOpen}
				title="Overeenkomst opzeggen"
				description={cancelAgreementDialogDescription(previewEffectiveDate, noticeDays)}
				confirmLabel="Bevestig opzegging"
				loadingLabel="Opzeggen..."
				onConfirm={async () => {
					const effectiveDate = await confirmCancelAgreement(agreement.id);
					toast.success(`Opgezegd per ${formatDbDateToUi(effectiveDate)}`);
					onCancelled();
				}}
			/>

			<ConfirmDeleteDialog
				open={deleteOpen}
				onOpenChange={setDeleteOpen}
				title="Overeenkomst verwijderen"
				description={
					<>
						Weet je zeker dat je de overeenkomst van <strong>{studentName}</strong> wilt verwijderen? Deze
						actie kan niet ongedaan worden gemaakt.
						<p className="mt-2 text-muted-foreground">
							Eerst wordt een eventuele Stripe-koppeling beëindigd. Pas daarna wordt de overeenkomst
							verwijderd.
						</p>
					</>
				}
				confirmLabel="Definitief verwijderen"
				onConfirm={async () => {
					const result = await deleteAgreementWithStripeUnlink(agreement.id);
					reportAgreementDeleteOutcome(result);
					if (result.ok === false) throw new Error(result.message);
					onDeleted();
				}}
			/>
		</>
	);
}
