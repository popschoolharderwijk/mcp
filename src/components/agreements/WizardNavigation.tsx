import type { AgreementWizardState } from '@/components/agreements/wizard/useAgreementWizard';
import { Button } from '@/components/ui/button';
import type { SlotWithStatus } from '@/lib/agreementSlots';

export function isWizardSaveDisabled(params: {
	slot: SlotWithStatus | null;
	saving: boolean;
	isTeacherOwnStudent: boolean;
	scheduledClassId?: string | null;
}): boolean {
	if (params.saving || params.isTeacherOwnStudent) return true;
	if (params.scheduledClassId) return false;
	return !params.slot || params.slot.status === 'occupied';
}

export function isWizardNextEnabled(stepIndex: number, highestStep: number, stepCanProceed: boolean): boolean {
	return stepIndex < highestStep || stepCanProceed;
}

function getWizardPrimaryButtonLabel(isLastStep: boolean, saving: boolean): string {
	if (!isLastStep) return 'Volgende';
	if (saving) return 'Bevestigen...';
	return 'Bevestigen';
}

interface WizardNavigationProps {
	wizard: AgreementWizardState;
}

export function WizardNavigation({ wizard }: WizardNavigationProps) {
	const saveDisabled = isWizardSaveDisabled({
		slot: wizard.form.slot,
		saving: wizard.saving,
		isTeacherOwnStudent: wizard.isTeacherOwnStudent,
		scheduledClassId: wizard.form.scheduledClassId,
	});
	const nextEnabled = isWizardNextEnabled(wizard.stepIndex, wizard.highestStep, wizard.stepCanProceed);
	const primaryLabel = getWizardPrimaryButtonLabel(wizard.isLastStep, wizard.saving);

	return (
		<div className="mt-6 flex justify-between gap-2">
			{!wizard.isFirstStep && (
				<Button variant="outline" onClick={wizard.prevStep}>
					Vorige
				</Button>
			)}
			<div className="flex-1" />
			{!wizard.isLastStep ? (
				<Button onClick={wizard.nextStep} disabled={!nextEnabled}>
					{primaryLabel}
				</Button>
			) : (
				<Button onClick={wizard.handleSave} disabled={saveDisabled}>
					{primaryLabel}
				</Button>
			)}
		</div>
	);
}
