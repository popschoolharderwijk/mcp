import { useEffect } from 'react';
import { useLessonGroupWizard } from '@/components/lesson-groups/wizard/useLessonGroupWizard';
import { useBreadcrumb } from '@/contexts/BreadcrumbContext';
import { DAY_NAMES } from '@/lib/date/day-index';
import { formatClassDisplayName } from '@/lib/lesson-groups/lessonGroupsMappers';
import { resolveLessonGroupWizardPageGate } from '@/lib/lesson-groups/lessonGroupWizardShellHelpers';
import { formatTime } from '@/lib/time/time-format';

function lessonGroupWizardBreadcrumbEmpty(isEditMode: boolean, selectedOffering: unknown, slot: unknown): boolean {
	if (!isEditMode) return true;
	if (!selectedOffering) return true;
	return !slot;
}

export function useLessonGroupWizardPage() {
	const wizard = useLessonGroupWizard();
	const pageGate = resolveLessonGroupWizardPageGate(wizard.authLoading, wizard.loading, wizard.canEdit);
	const { setBreadcrumbSuffix } = useBreadcrumb();

	useEffect(() => {
		if (lessonGroupWizardBreadcrumbEmpty(wizard.isEditMode, wizard.selectedOffering, wizard.form.slot)) {
			setBreadcrumbSuffix([]);
			return;
		}
		setBreadcrumbSuffix([
			{
				label: formatClassDisplayName({
					lessonFormName: wizard.selectedOffering.name,
					dayName: DAY_NAMES[wizard.form.slot.day_of_week] ?? '',
					startTime: formatTime(wizard.form.slot.start_time),
				}),
			},
		]);
		return () => setBreadcrumbSuffix([]);
	}, [wizard.isEditMode, wizard.selectedOffering, wizard.form.slot, setBreadcrumbSuffix]);

	return {
		wizard,
		pageGate,
		partialSlotHandlers: {
			onCancel: () => {
				wizard.setPartialOpen(false);
				wizard.clearSlot();
			},
			onConfirm: () => wizard.setPartialOpen(false),
		},
	};
}
