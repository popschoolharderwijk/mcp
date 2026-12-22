export type PublicSignupStepId = 'lesson-type' | 'offering' | 'choice' | 'details' | 'overview';

export function publicSignupHasOfferingStep(offeringCount: number): boolean {
	return offeringCount > 1;
}

function listPublicSignupStepIds(hasOfferingStep: boolean): PublicSignupStepId[] {
	const steps: PublicSignupStepId[] = ['lesson-type'];
	if (hasOfferingStep) steps.push('offering');
	steps.push('choice', 'details', 'overview');
	return steps;
}

function resolvePublicSignupStepId(step: number, hasOfferingStep: boolean): PublicSignupStepId | null {
	return listPublicSignupStepIds(hasOfferingStep)[step - 1] ?? null;
}

export function publicSignupStepNumber(stepId: PublicSignupStepId, hasOfferingStep: boolean): number {
	return listPublicSignupStepIds(hasOfferingStep).indexOf(stepId) + 1;
}

/** Which step body to render; later steps need a selected lesson type. */
export function resolvePublicSignupRenderStep(
	step: number,
	hasSelectedType: boolean,
	hasOfferingStep: boolean,
): PublicSignupStepId | null {
	const stepId = resolvePublicSignupStepId(step, hasOfferingStep);
	if (!stepId) return null;
	if (stepId !== 'lesson-type' && !hasSelectedType) return null;
	return stepId;
}
