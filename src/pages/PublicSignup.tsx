import { PageSkeleton } from '@/components/ui/page-skeleton';
import { resolvePublicSignupConfirmRecipientEmail } from '@/lib/signup/publicSignupHelpers';
import { PublicSignupDoneView } from './public-signup/PublicSignupDoneView';
import { PublicSignupLayout } from './public-signup/PublicSignupLayout';
import { usePublicSignupController } from './public-signup/usePublicSignupController';

export default function PublicSignup() {
	const flow = usePublicSignupController();

	if (flow.loading) {
		return <PageSkeleton variant="header-and-cards" />;
	}

	if (flow.done) {
		return <PublicSignupDoneView email={resolvePublicSignupConfirmRecipientEmail(flow.form)} />;
	}

	return (
		<PublicSignupLayout
			step={flow.step}
			highestReachedStep={flow.highestReachedStep}
			loading={flow.loading}
			hasOfferingStep={flow.hasOfferingStep}
			selectedType={flow.selectedType}
			lessonTypes={flow.lessonTypes}
			offerings={flow.offerings}
			offeringsLoading={flow.offeringsLoading}
			selectedOffering={flow.selectedOffering}
			joinableClasses={flow.joinableClasses}
			classesLoading={flow.classesLoading}
			selectedClassId={flow.selectedClassId}
			lessonFormOptions={flow.lessonFormOptions}
			selectedOption={flow.selectedOption}
			form={flow.form}
			error={flow.error}
			submitting={flow.submitting}
			captchaToken={flow.captchaToken}
			turnstileRef={flow.turnstileRef}
			onCaptchaToken={flow.setCaptchaToken}
			onSelectType={flow.handleSelectType}
			onSelectOffering={flow.handleSelectOffering}
			onSelectClassId={flow.setSelectedClassId}
			onSelectOption={flow.setSelectedOption}
			onFormChange={flow.setForm}
			onStepChange={flow.handleStepChange}
			onSubmit={flow.submit}
		/>
	);
}
