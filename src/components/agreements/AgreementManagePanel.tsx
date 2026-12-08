import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog';
import { DangerZoneCard } from '@/components/ui/danger-zone-card';
import { supabase } from '@/integrations/supabase/client';
import {
	DELETE_AGREEMENT_FALLBACK,
	type DeleteAgreementResult,
	resolveDeleteAgreementInvokeResult,
} from '@/lib/agreements/agreementDeleteInvokeHelpers';
import { getInvokeErrorMessage } from '@/lib/auth/invokeError';
import { getDisplayName } from '@/lib/display-name';
import type { AgreementTableRow } from '@/types/lesson-agreements';

interface AgreementManagePanelProps {
	agreement: AgreementTableRow;
	onDeleted: () => void;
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

export function AgreementManagePanel({ agreement, onDeleted }: AgreementManagePanelProps) {
	const [deleteOpen, setDeleteOpen] = useState(false);
	const studentName = getDisplayName(agreement.student);

	return (
		<>
			<DangerZoneCard
				description="Onomkeerbare acties voor deze lesovereenkomst"
				actionTitle="Overeenkomst verwijderen"
				actionDescription="Verwijder deze lesovereenkomst permanent, inclusief gekoppelde Stripe-facturering."
				actionLabel="Verwijder overeenkomst"
				onAction={() => setDeleteOpen(true)}
			/>

			<ConfirmDeleteDialog
				open={deleteOpen}
				onOpenChange={setDeleteOpen}
				title="Overeenkomst verwijderen"
				description={
					<>
						Weet je zeker dat je de lesovereenkomst van <strong>{studentName}</strong> wilt verwijderen?
						Deze actie kan niet ongedaan worden gemaakt.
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
