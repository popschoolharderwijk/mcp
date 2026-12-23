import { type FormEvent, type MutableRefObject, useEffect, useRef, useState } from 'react';
import { wizardDefaultStartDate } from '@/components/agreements/wizard/wizardDateDefaults';
import { LessonTypeOptionSelect, type OptionSnapshot } from '@/components/lesson-type-options/LessonTypeOptionSelect';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { DateOfBirthField } from '@/components/ui/date-of-birth-field';
import { Label } from '@/components/ui/label';
import { LessonTypeBadge } from '@/components/ui/lesson-type-badge';
import { SectionSkeleton } from '@/components/ui/page-skeleton';
import { PhoneInput } from '@/components/ui/phone-input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { getTurnstileSiteKey, TurnstileWidget, type TurnstileWidgetHandle } from '@/components/ui/turnstile-widget';
import { getDayNameFromDbIndex } from '@/lib/date/day-index';
import { getFrequencyLabel } from '@/lib/frequencies';
import { formatAudienceAgeRange } from '@/lib/signup/audienceAgeHelpers';
import {
	buildSignupOverviewRows,
	formatSignupPriceLabel,
	formatSignupTariffEuros,
	getPublicSignupFormValidationError,
	publicSignupToday,
	resolveSelectedJoinableClass,
	type SignupFormFields,
} from '@/lib/signup/publicSignupHelpers';
import { formatTime } from '@/lib/time/time-format';
import { cn } from '@/lib/utils';
import {
	type PublicSignupStepId,
	publicSignupStepNumber,
	resolvePublicSignupRenderStep,
} from './publicSignupStepSwitchHelpers';
import { SignupFormField } from './SignupFormField';
import type {
	JoinableClassOption,
	LessonType,
	PublicSignupFlowProps,
	PublicSignupLessonForm,
	PublicSignupLessonFormOption,
} from './types';

function SignupStepNav(props: {
	onPrevious: () => void;
	justifyBetween: boolean;
	next?: {
		label: string;
		disabled?: boolean;
		type?: 'button' | 'submit';
		onClick?: () => void;
	};
}) {
	return (
		<div className={`flex pt-4 ${props.justifyBetween ? 'justify-between' : 'justify-start'}`}>
			<Button type="button" variant="outline" onClick={props.onPrevious}>
				Vorige
			</Button>
			{props.next ? (
				<Button type={props.next.type ?? 'button'} disabled={props.next.disabled} onClick={props.next.onClick}>
					{props.next.label}
				</Button>
			) : null}
		</div>
	);
}

function useStepHeadingFocus(stepId: PublicSignupStepId) {
	const headingRef = useRef<HTMLHeadingElement | null>(null);
	useEffect(() => {
		if (!stepId) return;
		headingRef.current?.focus();
	}, [stepId]);
	return headingRef;
}

function LessonTypeStep(props: {
	lessonTypes: LessonType[];
	selectedType: LessonType | null;
	onSelectType: (lessonType: LessonType) => void;
}) {
	const headingRef = useStepHeadingFocus('lesson-type');
	return (
		<div className="space-y-4">
			<h2 ref={headingRef} tabIndex={-1} className="text-lg font-semibold outline-none">
				Welke les wil je volgen?
			</h2>
			<fieldset>
				<legend className="sr-only">Lestype</legend>
				<div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
					{props.lessonTypes.map((lessonType) => {
						const selected = props.selectedType?.id === lessonType.id;
						return (
							<button
								type="button"
								key={lessonType.id}
								onClick={() => props.onSelectType(lessonType)}
								aria-pressed={selected}
								className={cn(
									'rounded-lg border-2 p-4 text-left transition',
									selected ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50',
								)}
							>
								<LessonTypeBadge lessonType={lessonType} />
							</button>
						);
					})}
				</div>
			</fieldset>
		</div>
	);
}

function OfferingStepChoices(props: {
	offerings: PublicSignupLessonForm[];
	selectedOffering: PublicSignupLessonForm | null;
	onSelectOffering: (offering: PublicSignupLessonForm) => void;
}) {
	if (props.offerings.length === 0) {
		return <p className="text-sm text-muted-foreground">Geen lesvorm beschikbaar voor deze leeftijd.</p>;
	}
	return (
		<RadioGroup
			value={props.selectedOffering?.id ?? ''}
			onValueChange={(value) => selectOfferingById(props.offerings, value, props.onSelectOffering)}
			aria-label="Lesvorm"
		>
			{props.offerings.map((offering) => (
				<OfferingChoiceRow
					key={offering.id}
					offering={offering}
					selected={props.selectedOffering?.id === offering.id}
				/>
			))}
		</RadioGroup>
	);
}

function selectOfferingById(
	offerings: PublicSignupLessonForm[],
	value: string,
	onSelectOffering: (offering: PublicSignupLessonForm) => void,
): void {
	const offering = offerings.find((row) => row.id === value);
	if (!offering) return;
	onSelectOffering(offering);
}

function OfferingChoiceRow(props: { offering: PublicSignupLessonForm; selected: boolean }) {
	const age = formatAudienceAgeRange(props.offering.min_age, props.offering.max_age);
	return (
		<label
			htmlFor={`offering-${props.offering.id}`}
			className={cn(
				'flex cursor-pointer items-start gap-3 rounded-lg border-2 p-4 transition',
				props.selected ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50',
			)}
		>
			<RadioGroupItem value={props.offering.id} id={`offering-${props.offering.id}`} className="mt-1" />
			<span>
				<span className="block font-medium">{props.offering.name}</span>
				{age ? <span className="mt-1 block text-sm text-muted-foreground">{age}</span> : null}
			</span>
		</label>
	);
}

function OfferingStep(props: {
	offerings: PublicSignupLessonForm[];
	offeringsLoading: boolean;
	selectedOffering: PublicSignupLessonForm | null;
	dateOfBirth: string;
	onSelectOffering: (offering: PublicSignupLessonForm) => void;
	onDateOfBirth: (dateOfBirth: string) => void;
	onPrevious: () => void;
	onNext: () => void;
}) {
	const headingRef = useStepHeadingFocus('offering');
	if (props.offeringsLoading) return <SectionSkeleton />;

	return (
		<div className="space-y-4">
			<h2 ref={headingRef} tabIndex={-1} className="text-lg font-semibold outline-none">
				Kies een lesvorm
			</h2>
			<DateOfBirthField
				id="signup-offering-dob"
				label="Geboortedatum"
				value={props.dateOfBirth || null}
				onChange={(date_of_birth) => props.onDateOfBirth(date_of_birth ?? '')}
			/>
			<OfferingStepChoices
				offerings={props.offerings}
				selectedOffering={props.selectedOffering}
				onSelectOffering={props.onSelectOffering}
			/>
			<SignupStepNav
				onPrevious={props.onPrevious}
				justifyBetween
				next={{ label: 'Volgende', disabled: !props.selectedOffering, onClick: props.onNext }}
			/>
		</div>
	);
}

function joinableClassListReady(dateOfBirth: string, classesLoading: boolean): boolean {
	if (!dateOfBirth.trim()) return false;
	return !classesLoading;
}

function JoinableClassHints(props: { dateOfBirth: string; classesLoading: boolean; classCount: number }) {
	if (!props.dateOfBirth.trim()) {
		return <p className="text-sm text-muted-foreground">Vul je geboortedatum in om beschikbare klassen te zien.</p>;
	}
	if (props.classesLoading) return <SectionSkeleton />;
	if (props.classCount === 0) {
		return (
			<p className="text-sm text-muted-foreground">Geen klassen met vrije plekken. Je kunt op de wachtlijst.</p>
		);
	}
	return null;
}

function signupDateFieldValue(dateOfBirth: string): string | null {
	if (!dateOfBirth) return null;
	return dateOfBirth;
}

function signupDateFieldChange(dateOfBirth: string | null): string {
	if (!dateOfBirth) return '';
	return dateOfBirth;
}

function selectedClassRadioValue(selectedClassId: string | 'waitlist' | null): string {
	if (!selectedClassId) return '';
	return selectedClassId;
}

function classIdFromRadioValue(value: string): string | 'waitlist' {
	if (value === 'waitlist') return 'waitlist';
	return value;
}

function JoinableClassRadioList(props: {
	classes: JoinableClassOption[];
	classesLoading: boolean;
	selectedClassId: string | 'waitlist' | null;
	offering: PublicSignupLessonForm;
	dateOfBirth: string;
	onSelectClassId: (classId: string | 'waitlist') => void;
}) {
	if (!joinableClassListReady(props.dateOfBirth, props.classesLoading)) return null;
	const onDate = publicSignupToday();
	return (
		<RadioGroup
			value={selectedClassRadioValue(props.selectedClassId)}
			onValueChange={(value) => props.onSelectClassId(classIdFromRadioValue(value))}
			aria-label="Klas"
		>
			{props.classes.map((scheduledClass) => {
				const age = formatAudienceAgeRange(scheduledClass.min_age, scheduledClass.max_age);
				const price = formatSignupPriceLabel(
					formatSignupTariffEuros(
						scheduledClass.price_youth_cents,
						scheduledClass.price_adult_cents,
						props.dateOfBirth,
						onDate,
					),
					props.offering.payment_mode,
				);
				return (
					<label
						key={scheduledClass.id}
						htmlFor={`class-${scheduledClass.id}`}
						className={cn(
							'flex cursor-pointer items-start gap-3 rounded-lg border-2 p-4 transition',
							props.selectedClassId === scheduledClass.id
								? 'border-primary bg-primary/5'
								: 'border-border hover:border-primary/50',
						)}
					>
						<RadioGroupItem value={scheduledClass.id} id={`class-${scheduledClass.id}`} className="mt-1" />
						<span>
							<span className="block font-medium">
								{getDayNameFromDbIndex(scheduledClass.day_of_week)}{' '}
								{formatTime(scheduledClass.start_time)}
							</span>
							<span className="mt-1 block text-sm text-muted-foreground">
								{scheduledClass.duration_minutes} min · {getFrequencyLabel(scheduledClass.frequency)} ·{' '}
								{price}
							</span>
							<span className="block text-sm text-muted-foreground">
								{scheduledClass.teacher_name ? `Docent: ${scheduledClass.teacher_name} · ` : ''}
								{scheduledClass.seats_left} plekken vrij
								{age ? ` · ${age}` : ''}
							</span>
						</span>
					</label>
				);
			})}
			<label
				htmlFor="class-waitlist"
				className={cn(
					'flex cursor-pointer items-start gap-3 rounded-lg border-2 border-dashed p-4 transition',
					props.selectedClassId === 'waitlist'
						? 'border-primary bg-primary/5'
						: 'border-border hover:border-primary/50',
				)}
			>
				<RadioGroupItem value="waitlist" id="class-waitlist" className="mt-1" />
				<span>
					<span className="block font-medium">Zet me op de wachtlijst</span>
					<span className="text-sm text-muted-foreground">
						We nemen contact op zodra een plek beschikbaar is.
					</span>
				</span>
			</label>
		</RadioGroup>
	);
}

function JoinableClassSelection(props: {
	classes: JoinableClassOption[];
	classesLoading: boolean;
	selectedClassId: string | 'waitlist' | null;
	offering: PublicSignupLessonForm;
	dateOfBirth: string;
	onSelectClassId: (classId: string | 'waitlist') => void;
	onDateOfBirth: (dateOfBirth: string) => void;
}) {
	return (
		<div className="space-y-3">
			<DateOfBirthField
				id="signup-class-dob"
				label="Geboortedatum *"
				value={signupDateFieldValue(props.dateOfBirth)}
				onChange={(date_of_birth) => props.onDateOfBirth(signupDateFieldChange(date_of_birth))}
				required
			/>
			<JoinableClassHints
				dateOfBirth={props.dateOfBirth}
				classesLoading={props.classesLoading}
				classCount={props.classes.length}
			/>
			<JoinableClassRadioList
				classes={props.classes}
				classesLoading={props.classesLoading}
				selectedClassId={props.selectedClassId}
				offering={props.offering}
				dateOfBirth={props.dateOfBirth}
				onSelectClassId={props.onSelectClassId}
			/>
		</div>
	);
}

function StaffAssignedSelection(props: {
	lessonFormName: string;
	lessonFormOptions: PublicSignupLessonFormOption[];
	selectedOption: OptionSnapshot | null;
	dateOfBirth: string | null | undefined;
	tariffOnDate: string;
	onSelectOption: (option: OptionSnapshot | null) => void;
}) {
	return (
		<div className="space-y-4">
			<p className="text-sm text-muted-foreground">
				Je meldt je aan voor {props.lessonFormName}. Kies hieronder hoe vaak en hoe lang je per les wilt komen.
				De prijs wordt direct getoond.
			</p>
			{props.lessonFormOptions.length === 0 ? (
				<p className="text-sm text-muted-foreground">
					Er zijn nog geen opties ingesteld voor deze lesvorm. Neem contact op met de school.
				</p>
			) : (
				<div className="space-y-2">
					<Label htmlFor="signup-option">Duur, frequentie en prijs</Label>
					<LessonTypeOptionSelect
						id="signup-option"
						options={props.lessonFormOptions}
						value={props.selectedOption}
						onChange={props.onSelectOption}
						dateOfBirth={props.dateOfBirth}
						onDate={props.tariffOnDate}
					/>
				</div>
			)}
		</div>
	);
}

function choiceStepCanContinue(
	joinClass: boolean,
	props: { dateOfBirth: string; selectedClassId: string | 'waitlist' | null; selectedOption: OptionSnapshot | null },
): boolean {
	if (joinClass) return Boolean(props.dateOfBirth.trim() && props.selectedClassId);
	return Boolean(props.selectedOption);
}

function ChoiceStep(props: {
	selectedOffering: PublicSignupLessonForm;
	joinableClasses: JoinableClassOption[];
	classesLoading: boolean;
	selectedClassId: string | 'waitlist' | null;
	lessonFormOptions: PublicSignupLessonFormOption[];
	selectedOption: OptionSnapshot | null;
	dateOfBirth: string;
	tariffOnDate: string;
	error: string | null;
	onSelectClassId: (classId: string | 'waitlist') => void;
	onSelectOption: (option: OptionSnapshot | null) => void;
	onDateOfBirth: (dateOfBirth: string) => void;
	onPrevious: () => void;
	onNext: () => void;
}) {
	const headingRef = useStepHeadingFocus('choice');
	const joinClass = props.selectedOffering.signup_policy === 'join_class';
	const canContinue = choiceStepCanContinue(joinClass, props);

	return (
		<div className="space-y-4">
			<h2 ref={headingRef} tabIndex={-1} className="text-lg font-semibold outline-none">
				<ChoiceStepHeading joinClass={joinClass} />
			</h2>
			<ChoiceStepError error={props.error} />
			<ChoiceStepSelection joinClass={joinClass} props={props} />
			<SignupStepNav
				onPrevious={props.onPrevious}
				justifyBetween
				next={{ label: 'Volgende', disabled: !canContinue, onClick: props.onNext }}
			/>
		</div>
	);
}

function ChoiceStepHeading({ joinClass }: { joinClass: boolean }) {
	if (joinClass) return 'Kies een klas';
	return 'Kies hoe vaak en hoe lang';
}

function ChoiceStepError({ error }: { error: string | null }) {
	if (!error) return null;
	return <Alert variant="error">{error}</Alert>;
}

function ChoiceStepSelection({
	joinClass,
	props,
}: {
	joinClass: boolean;
	props: {
		selectedOffering: PublicSignupLessonForm;
		joinableClasses: JoinableClassOption[];
		classesLoading: boolean;
		selectedClassId: string | 'waitlist' | null;
		lessonFormOptions: PublicSignupLessonFormOption[];
		selectedOption: OptionSnapshot | null;
		dateOfBirth: string;
		tariffOnDate: string;
		onSelectClassId: (classId: string | 'waitlist') => void;
		onSelectOption: (option: OptionSnapshot | null) => void;
		onDateOfBirth: (dateOfBirth: string) => void;
	};
}) {
	if (joinClass) {
		return (
			<JoinableClassSelection
				classes={props.joinableClasses}
				classesLoading={props.classesLoading}
				selectedClassId={props.selectedClassId}
				offering={props.selectedOffering}
				dateOfBirth={props.dateOfBirth}
				onSelectClassId={props.onSelectClassId}
				onDateOfBirth={props.onDateOfBirth}
			/>
		);
	}
	return (
		<StaffAssignedSelection
			lessonFormName={props.selectedOffering.name}
			lessonFormOptions={props.lessonFormOptions}
			selectedOption={props.selectedOption}
			dateOfBirth={signupDateFieldValue(props.dateOfBirth)}
			tariffOnDate={props.tariffOnDate}
			onSelectOption={props.onSelectOption}
		/>
	);
}

function DetailsStep(props: {
	form: SignupFormFields;
	onFormChange: (form: SignupFormFields) => void;
	onPrevious: () => void;
	onNext: () => void;
}) {
	const headingRef = useStepHeadingFocus('details');
	const [error, setError] = useState<string | null>(null);

	const handleContinue = (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (!event.currentTarget.checkValidity()) {
			event.currentTarget.reportValidity();
			return;
		}
		const validationError = getPublicSignupFormValidationError(props.form);
		if (validationError) {
			setError(validationError);
			return;
		}
		setError(null);
		props.onNext();
	};

	return (
		<form className="space-y-4" onSubmit={handleContinue} noValidate>
			<h2 ref={headingRef} tabIndex={-1} className="text-lg font-semibold outline-none">
				Jouw gegevens
			</h2>
			{error ? (
				<div role="alert">
					<Alert variant="error">{error}</Alert>
				</div>
			) : null}
			<div className="grid grid-cols-2 gap-3">
				<SignupFormField
					id="signup-first-name"
					label="Voornaam *"
					value={props.form.first_name}
					onChange={(first_name) => props.onFormChange({ ...props.form, first_name })}
					placeholder="Jan"
					autoComplete="given-name"
					required
				/>
				<SignupFormField
					id="signup-last-name"
					label="Achternaam *"
					value={props.form.last_name}
					onChange={(last_name) => props.onFormChange({ ...props.form, last_name })}
					placeholder="Jansen"
					autoComplete="family-name"
					required
				/>
			</div>
			<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
				<SignupFormField
					id="signup-email"
					label="E-mail *"
					type="email"
					value={props.form.email}
					onChange={(email) => props.onFormChange({ ...props.form, email })}
					placeholder="leerling@voorbeeld.nl"
					autoComplete="email"
					required
				/>
				<DateOfBirthField
					id="signup-dob"
					label="Geboortedatum *"
					value={props.form.date_of_birth || null}
					onChange={(date_of_birth) =>
						props.onFormChange({ ...props.form, date_of_birth: date_of_birth ?? '' })
					}
					required
				/>
			</div>
			<PhoneInput
				id="signup-phone"
				label="Telefoonnummer"
				value={props.form.phone_number}
				onChange={(phone_number) => props.onFormChange({ ...props.form, phone_number })}
				autoComplete="tel-national"
			/>
			<div className="space-y-3 border-t pt-4">
				<p className="text-sm font-medium">Ouder/verzorger (indien minderjarig)</p>
				<SignupFormField
					id="signup-parent-name"
					label="Naam ouder"
					value={props.form.parent_name}
					onChange={(parent_name) => props.onFormChange({ ...props.form, parent_name })}
					placeholder="Jan Jansen"
					autoComplete="name"
				/>
				<SignupFormField
					id="signup-parent-email"
					label="E-mail ouder"
					type="email"
					value={props.form.parent_email}
					onChange={(parent_email) => props.onFormChange({ ...props.form, parent_email })}
					placeholder="ouder@voorbeeld.nl"
					autoComplete="email"
				/>
				<PhoneInput
					id="signup-parent-phone"
					label="Telefoon ouder"
					value={props.form.parent_phone_number}
					onChange={(parent_phone_number) => props.onFormChange({ ...props.form, parent_phone_number })}
					autoComplete="tel-national"
				/>
			</div>
			<div>
				<Label htmlFor="notes">Opmerkingen</Label>
				<textarea
					id="notes"
					name="notes"
					className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"
					rows={3}
					value={props.form.notes}
					onChange={(event) => props.onFormChange({ ...props.form, notes: event.target.value })}
				/>
			</div>
			<SignupStepNav onPrevious={props.onPrevious} justifyBetween next={{ label: 'Volgende', type: 'submit' }} />
		</form>
	);
}

function SignupOverviewCaptcha(props: {
	captchaToken: string | null;
	turnstileRef: MutableRefObject<TurnstileWidgetHandle | null>;
	onCaptchaToken: (token: string | null) => void;
	submitting: boolean;
	onPrevious: () => void;
}) {
	const siteKey = getTurnstileSiteKey();
	return (
		<>
			{siteKey ? (
				<TurnstileWidget siteKey={siteKey} onToken={props.onCaptchaToken} widgetRef={props.turnstileRef} />
			) : (
				<Alert variant="warning">Turnstile is niet geconfigureerd (VITE_TURNSTILE_SITE_KEY).</Alert>
			)}
			<SignupStepNav
				onPrevious={props.onPrevious}
				justifyBetween
				next={{
					label: props.submitting ? 'Versturen...' : 'Aanmelden',
					type: 'submit',
					disabled: props.submitting || !props.captchaToken,
				}}
			/>
		</>
	);
}

function OverviewStep(props: {
	selectedType: LessonType;
	selectedOffering: PublicSignupLessonForm;
	joinableClasses: JoinableClassOption[];
	selectedClassId: string | 'waitlist' | null;
	selectedOption: OptionSnapshot | null;
	form: SignupFormFields;
	error: string | null;
	submitting: boolean;
	captchaToken: string | null;
	turnstileRef: MutableRefObject<TurnstileWidgetHandle | null>;
	onCaptchaToken: (token: string | null) => void;
	onPrevious: () => void;
	onSubmit: (event: FormEvent) => void;
}) {
	const headingRef = useStepHeadingFocus('overview');
	const rows = buildSignupOverviewRows({
		lessonTypeName: props.selectedType.name,
		lessonFormName: props.selectedOffering.name,
		signupPolicy: props.selectedOffering.signup_policy,
		paymentMode: props.selectedOffering.payment_mode,
		isWaitlist: props.selectedClassId === 'waitlist',
		scheduledClass: resolveSelectedJoinableClass(props.joinableClasses, props.selectedClassId),
		option: props.selectedOption,
		form: props.form,
		onDate: publicSignupToday(),
	});

	return (
		<form className="space-y-4" onSubmit={props.onSubmit}>
			<h2 ref={headingRef} tabIndex={-1} className="text-lg font-semibold outline-none">
				Controleer je aanmelding
			</h2>
			<p className="text-sm text-muted-foreground">
				Klopt alles? Na het versturen sturen we een bevestigingslink naar je e-mail.
			</p>
			{props.error ? (
				<div role="alert">
					<Alert variant="error">{props.error}</Alert>
				</div>
			) : null}
			<dl className="divide-y rounded-md border">
				{rows.map((row) => (
					<div key={row.label} className="grid gap-1 px-4 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4">
						<dt className="text-sm font-medium text-muted-foreground">{row.label}</dt>
						<dd className="text-sm">{row.value}</dd>
					</div>
				))}
			</dl>
			<SignupOverviewCaptcha
				captchaToken={props.captchaToken}
				turnstileRef={props.turnstileRef}
				onCaptchaToken={props.onCaptchaToken}
				submitting={props.submitting}
				onPrevious={props.onPrevious}
			/>
		</form>
	);
}

function PublicSignupChoicePanel(props: {
	flow: PublicSignupFlowProps;
	previousStep: (current: PublicSignupStepId) => void;
	nextStep: (current: PublicSignupStepId) => void;
}) {
	const { flow, previousStep, nextStep } = props;
	if (flow.offeringsLoading) return <SectionSkeleton />;
	if (!flow.selectedOffering)
		return <PublicSignupChoiceUnavailable flow={flow} onPrevious={() => previousStep('choice')} />;
	return (
		<ChoiceStep
			selectedOffering={flow.selectedOffering}
			joinableClasses={flow.joinableClasses}
			classesLoading={flow.classesLoading}
			selectedClassId={flow.selectedClassId}
			lessonFormOptions={flow.lessonFormOptions}
			selectedOption={flow.selectedOption}
			dateOfBirth={flow.form.date_of_birth}
			tariffOnDate={wizardDefaultStartDate()}
			error={flow.error}
			onSelectClassId={flow.onSelectClassId}
			onSelectOption={flow.onSelectOption}
			onDateOfBirth={(date_of_birth) => flow.onFormChange({ ...flow.form, date_of_birth })}
			onPrevious={() => previousStep('choice')}
			onNext={() => nextStep('choice')}
		/>
	);
}

function PublicSignupChoiceUnavailable(props: { flow: PublicSignupFlowProps; onPrevious: () => void }) {
	if (props.flow.offerings.length === 0) {
		return (
			<div className="space-y-4">
				<p className="text-sm text-muted-foreground">Geen lesvorm beschikbaar voor deze leeftijd.</p>
				<SignupStepNav onPrevious={props.onPrevious} justifyBetween={false} />
			</div>
		);
	}
	return <SectionSkeleton />;
}

function PublicSignupStepPanel(props: { stepId: PublicSignupStepId; flow: PublicSignupFlowProps }) {
	const { stepId, flow } = props;
	const previousStep = (current: PublicSignupStepId) =>
		flow.onStepChange(publicSignupStepNumber(current, flow.hasOfferingStep) - 1);
	const nextStep = (current: PublicSignupStepId) =>
		flow.onStepChange(publicSignupStepNumber(current, flow.hasOfferingStep) + 1);

	const early = publicSignupEarlyStepPanel(stepId, flow, previousStep, nextStep);
	if (early) return early;
	return publicSignupLaterStepPanel(stepId, flow, previousStep, nextStep);
}

function publicSignupEarlyStepPanel(
	stepId: PublicSignupStepId,
	flow: PublicSignupFlowProps,
	previousStep: (current: PublicSignupStepId) => void,
	nextStep: (current: PublicSignupStepId) => void,
) {
	if (stepId === 'lesson-type') {
		return (
			<LessonTypeStep
				lessonTypes={flow.lessonTypes}
				selectedType={flow.selectedType}
				onSelectType={flow.onSelectType}
			/>
		);
	}
	if (stepId === 'offering') {
		return (
			<OfferingStep
				offerings={flow.offerings}
				offeringsLoading={flow.offeringsLoading}
				selectedOffering={flow.selectedOffering}
				dateOfBirth={flow.form.date_of_birth}
				onSelectOffering={flow.onSelectOffering}
				onDateOfBirth={(date_of_birth) => flow.onFormChange({ ...flow.form, date_of_birth })}
				onPrevious={() => previousStep('offering')}
				onNext={() => nextStep('offering')}
			/>
		);
	}
	return null;
}

function publicSignupLaterStepPanel(
	stepId: PublicSignupStepId,
	flow: PublicSignupFlowProps,
	previousStep: (current: PublicSignupStepId) => void,
	nextStep: (current: PublicSignupStepId) => void,
) {
	if (stepId === 'choice') {
		return <PublicSignupChoicePanel flow={flow} previousStep={previousStep} nextStep={nextStep} />;
	}
	if (stepId === 'details') {
		return (
			<DetailsStep
				form={flow.form}
				onFormChange={flow.onFormChange}
				onPrevious={() => previousStep('details')}
				onNext={() => nextStep('details')}
			/>
		);
	}
	return publicSignupOverviewStepPanel(flow, previousStep);
}

function publicSignupOverviewStepPanel(
	flow: PublicSignupFlowProps,
	previousStep: (current: PublicSignupStepId) => void,
) {
	const selectedType = flow.selectedType;
	const selectedOffering = flow.selectedOffering;
	if (!selectedType) return null;
	if (!selectedOffering) return null;
	return (
		<OverviewStep
			selectedType={selectedType}
			selectedOffering={selectedOffering}
			joinableClasses={flow.joinableClasses}
			selectedClassId={flow.selectedClassId}
			selectedOption={flow.selectedOption}
			form={flow.form}
			error={flow.error}
			submitting={flow.submitting}
			captchaToken={flow.captchaToken}
			turnstileRef={flow.turnstileRef}
			onCaptchaToken={flow.onCaptchaToken}
			onPrevious={() => previousStep('overview')}
			onSubmit={flow.onSubmit}
		/>
	);
}

export function PublicSignupSteps(props: PublicSignupFlowProps) {
	const renderStep = resolvePublicSignupRenderStep(props.step, props.selectedType !== null, props.hasOfferingStep);
	if (renderStep === null) return null;
	return <PublicSignupStepPanel stepId={renderStep} flow={props} />;
}
