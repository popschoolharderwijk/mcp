import { PartialSlotConfirmDialog } from '@/components/agreements/PartialSlotConfirmDialog';
import { WizardNavigation } from '@/components/agreements/WizardNavigation';
import { WizardStepBody } from '@/components/agreements/WizardStepBody';
import { type WizardStep, WizardStepIndicator } from '@/components/agreements/WizardStepIndicator';
import { useAgreementWizard } from '@/components/agreements/wizard/useAgreementWizard';
import { PageHeader } from '@/components/ui/page-header';

export default function AgreementWizard() {
	const wizard = useAgreementWizard();

	return (
		<>
			<div className="mb-6">
				<PageHeader title="Nieuwe overeenkomst" />
			</div>

			<div className="max-w-2xl">
				<WizardStepIndicator<WizardStep>
					stepIndex={wizard.stepIndex}
					highestReachedStepIndex={wizard.highestStep}
					onStepChange={wizard.setStep}
				/>

				<div className="mt-6 rounded-lg border bg-card p-6">
					<WizardStepBody wizard={wizard} />
				</div>

				<WizardNavigation wizard={wizard} />
			</div>

			<PartialSlotConfirmDialog
				open={wizard.partialConfirmOpen}
				slot={wizard.form.slot}
				onCancel={() => wizard.setPartialConfirmOpen(false)}
				onConfirm={() => wizard.setPartialConfirmOpen(false)}
			/>
		</>
	);
}
