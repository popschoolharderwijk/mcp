import { BrandLockup } from '@/components/layout/BrandLockup';
import { Stepper } from '@/components/ui/stepper';
import { resolveSignupChoiceStepLabel } from '@/lib/signup/publicSignupHelpers';
import { PublicSignupSteps } from './PublicSignupSteps';
import type { PublicSignupFlowProps } from './types';

function publicSignupOfferingStepItem(hasOfferingStep: boolean): Array<{ id: string; label: string }> {
	if (!hasOfferingStep) return [];
	return [{ id: 'offering', label: 'Lesvorm' }];
}

function publicSignupLayoutSrLabel(signupPolicy: string | undefined): string {
	if (signupPolicy === 'join_class') return 'Aanmelding voor een bestaande klas';
	return 'Aanmelding voor lessen';
}

export function PublicSignupLayout(props: PublicSignupFlowProps) {
	const steps = [
		{ id: 'lesson-type', label: 'Lestype' },
		...publicSignupOfferingStepItem(props.hasOfferingStep),
		{ id: 'choice', label: resolveSignupChoiceStepLabel(props.selectedOffering?.signup_policy) },
		{ id: 'details', label: 'Gegevens' },
		{ id: 'overview', label: 'Overzicht' },
	];

	return (
		<div className="min-h-screen bg-background py-8 px-4">
			<div className="max-w-2xl mx-auto">
				<header className="mb-8 text-center">
					<div className="mb-3 flex justify-center">
						<BrandLockup />
					</div>
					<h1 className="text-3xl font-bold">Aanmelden voor lessen</h1>
					<p className="sr-only">{publicSignupLayoutSrLabel(props.selectedOffering?.signup_policy)}</p>
					<Stepper
						className="mt-6"
						steps={steps}
						currentStep={props.step}
						highestReachedStep={props.highestReachedStep}
						onStepSelect={props.onStepChange}
					/>
				</header>

				<main className="rounded-lg border bg-card p-6">
					<PublicSignupSteps {...props} />
				</main>
			</div>
		</div>
	);
}
