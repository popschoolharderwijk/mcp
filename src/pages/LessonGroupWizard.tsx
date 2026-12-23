import { Navigate } from 'react-router-dom';
import { PartialSlotConfirmDialog } from '@/components/agreements/PartialSlotConfirmDialog';
import { WizardStepIndicator } from '@/components/agreements/WizardStepIndicator';
import { LessonGroupWizardNavigation } from '@/components/lesson-groups/wizard/LessonGroupWizardNavigation';
import { LessonGroupStepBody } from '@/components/lesson-groups/wizard/LessonGroupWizardPageParts';
import { LG_STEPS, type LGStep } from '@/components/lesson-groups/wizard/lessonGroupWizardTypes';
import { PageHeader } from '@/components/ui/page-header';
import { PageSkeleton } from '@/components/ui/page-skeleton';
import { useLessonGroupWizardPage } from '@/hooks/useLessonGroupWizardPage';
import {
	shouldRedirectLessonGroupWizard,
	shouldShowLessonGroupWizardLoading,
} from '@/lib/lesson-groups/lessonGroupWizardShellHelpers';

function lessonGroupWizardLessonFormName(offering: { name: string } | undefined): string {
	if (!offering) return '';
	return offering.name;
}

function resolveLessonGroupWizardTitle(isEditMode: boolean, lessonFormName: string): string {
	if (isEditMode) {
		return lessonFormName || 'Klas bewerken';
	}
	return 'Nieuwe klas';
}

function resolveLessonGroupWizardSubtitle(isEditMode: boolean): string {
	if (isEditMode) {
		return 'Wijzig de klas en de deelnemers';
	}
	return 'Stap voor stap een klas inplannen';
}

export default function LessonGroupWizard() {
	const { wizard, pageGate, partialSlotHandlers } = useLessonGroupWizardPage();

	if (shouldShowLessonGroupWizardLoading(pageGate)) {
		return <PageSkeleton variant="header-and-tabs" />;
	}

	if (shouldRedirectLessonGroupWizard(pageGate)) {
		return <Navigate to="/lesson-groups" replace />;
	}

	return (
		<>
			<div className="mb-6">
				<PageHeader
					title={resolveLessonGroupWizardTitle(
						wizard.isEditMode,
						lessonGroupWizardLessonFormName(wizard.selectedOffering),
					)}
					subtitle={resolveLessonGroupWizardSubtitle(wizard.isEditMode)}
				/>
			</div>

			<div className="max-w-3xl">
				<WizardStepIndicator<LGStep>
					stepIndex={wizard.stepIndex}
					highestReachedStepIndex={wizard.highestStep}
					onStepChange={wizard.setStep}
					steps={LG_STEPS}
				/>

				<div className="mt-6 rounded-lg border bg-card p-6">
					<LessonGroupStepBody wizard={wizard} />
				</div>

				<LessonGroupWizardNavigation wizard={wizard} />
			</div>

			<PartialSlotConfirmDialog
				open={wizard.partialOpen}
				slot={wizard.form.slot}
				onCancel={partialSlotHandlers.onCancel}
				onConfirm={partialSlotHandlers.onConfirm}
			/>
		</>
	);
}
