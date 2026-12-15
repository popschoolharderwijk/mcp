import { type FormEvent, type MutableRefObject, useState } from 'react';
import { wizardDefaultStartDate } from '@/components/agreements/wizard/wizardDateDefaults';
import { LessonTypeOptionSelect, type OptionSnapshot } from '@/components/lesson-type-options/LessonTypeOptionSelect';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { DateOfBirthField } from '@/components/ui/date-of-birth-field';
import { Label } from '@/components/ui/label';
import { PhoneInput } from '@/components/ui/phone-input';
import { getTurnstileSiteKey, TurnstileWidget, type TurnstileWidgetHandle } from '@/components/ui/turnstile-widget';
import { DAY_NAMES } from '@/lib/date/day-index';
import { getFrequencyLabel } from '@/lib/frequencies';
import {
	buildSignupOverviewRows,
	getPublicSignupFormValidationError,
	needsManualSignupChoiceNext,
	resolveSelectedSignupGroup,
	type SignupFormFields,
} from '@/lib/signup/publicSignupHelpers';
import type { LessonTypeOptionRow } from '@/types/lesson-agreements';
import { resolvePublicSignupRenderStep } from './publicSignupStepSwitchHelpers';
import { SignupFormField } from './SignupFormField';
import type { GroupOption, LessonType, PublicSignupFlowProps } from './types';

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

function LessonTypeStep(props: {
	lessonTypes: LessonType[];
	selectedType: LessonType | null;
	onSelectType: (lessonType: LessonType) => void;
}) {
	return (
		<div className="space-y-4">
			<h2 className="text-lg font-semibold">Welke les wil je volgen?</h2>
			<div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
				{props.lessonTypes.map((lessonType) => (
					<button
						type="button"
						key={lessonType.id}
						onClick={() => props.onSelectType(lessonType)}
						className={`rounded-lg border-2 p-4 text-left transition ${
							props.selectedType?.id === lessonType.id
								? 'border-primary bg-primary/5'
								: 'border-border hover:border-primary/50'
						}`}
					>
						<div className="font-medium">{lessonType.name}</div>
						{lessonType.is_group_lesson ? (
							<div className="mt-1 text-xs text-muted-foreground">Groepsles</div>
						) : null}
					</button>
				))}
			</div>
		</div>
	);
}

function GroupLessonSelection(props: {
	groups: GroupOption[];
	selectedGroupId: string | 'waitlist' | null;
	onSelectGroupId: (groupId: string | 'waitlist') => void;
}) {
	return (
		<div className="space-y-2">
			{props.groups.length === 0 ? (
				<p className="text-sm text-muted-foreground">Geen actieve groepen beschikbaar.</p>
			) : null}
			{props.groups.map((group) => (
				<button
					type="button"
					key={group.id}
					onClick={() => props.onSelectGroupId(group.id)}
					className={`w-full rounded-lg border-2 p-4 text-left transition ${
						props.selectedGroupId === group.id
							? 'border-primary bg-primary/5'
							: 'border-border hover:border-primary/50'
					}`}
				>
					<div className="font-medium">{group.name}</div>
					<div className="mt-1 text-sm text-muted-foreground">
						{DAY_NAMES[group.day_of_week]} {group.start_time.slice(0, 5)} · {group.duration_minutes} min ·{' '}
						{getFrequencyLabel(group.frequency)}
					</div>
					<div className="text-sm text-muted-foreground">
						{group.teacher_name ? `Docent: ${group.teacher_name}` : ''} · {group.members_count} deelnemers ·
						€{Number(group.price_per_lesson).toFixed(2)} per les
					</div>
				</button>
			))}
			<button
				type="button"
				onClick={() => props.onSelectGroupId('waitlist')}
				className={`w-full rounded-lg border-2 border-dashed p-4 text-left transition ${
					props.selectedGroupId === 'waitlist'
						? 'border-primary bg-primary/5'
						: 'border-border hover:border-primary/50'
				}`}
			>
				<div className="font-medium">Zet me op de wachtlijst</div>
				<div className="text-sm text-muted-foreground">We nemen contact op zodra een plek beschikbaar is.</div>
			</button>
		</div>
	);
}

function IndividualLessonSelection(props: {
	lessonTypeName: string;
	lessonTypeOptions: LessonTypeOptionRow[];
	selectedOption: OptionSnapshot | null;
	dateOfBirth: string | null | undefined;
	tariffOnDate: string;
	onSelectOption: (option: OptionSnapshot | null) => void;
}) {
	return (
		<div className="space-y-4">
			<p className="text-sm text-muted-foreground">
				Je meldt je aan voor individuele {props.lessonTypeName}-les. Kies hieronder hoe vaak en hoe lang je per
				les wilt komen. De prijs per les wordt direct getoond.
			</p>
			{props.lessonTypeOptions.length === 0 ? (
				<p className="text-sm text-muted-foreground">
					Er zijn nog geen opties ingesteld voor deze les. Vul je gegevens in op de volgende stap; we nemen
					contact op om de details af te stemmen.
				</p>
			) : (
				<div className="space-y-2">
					<Label>Duur, frequentie en prijs</Label>
					<LessonTypeOptionSelect
						options={props.lessonTypeOptions}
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

function ChoiceStep(props: {
	selectedType: LessonType;
	groups: GroupOption[];
	selectedGroupId: string | 'waitlist' | null;
	lessonTypeOptions: LessonTypeOptionRow[];
	selectedOption: OptionSnapshot | null;
	dateOfBirth: string | null | undefined;
	tariffOnDate: string;
	onSelectGroupId: (groupId: string | 'waitlist') => void;
	onSelectOption: (option: OptionSnapshot | null) => void;
	onPrevious: () => void;
	onNext: () => void;
}) {
	const needsManualNext = needsManualSignupChoiceNext(
		props.selectedType.is_group_lesson,
		props.lessonTypeOptions.length,
	);

	return (
		<div className="space-y-4">
			<h2 className="text-lg font-semibold">
				{props.selectedType.is_group_lesson ? 'Kies een groep' : 'Kies hoe vaak en hoe lang'}
			</h2>
			{props.selectedType.is_group_lesson ? (
				<GroupLessonSelection
					groups={props.groups}
					selectedGroupId={props.selectedGroupId}
					onSelectGroupId={(groupId) => {
						props.onSelectGroupId(groupId);
						props.onNext();
					}}
				/>
			) : (
				<IndividualLessonSelection
					lessonTypeName={props.selectedType.name}
					lessonTypeOptions={props.lessonTypeOptions}
					selectedOption={props.selectedOption}
					dateOfBirth={props.dateOfBirth}
					tariffOnDate={props.tariffOnDate}
					onSelectOption={(option) => {
						props.onSelectOption(option);
						if (option) props.onNext();
					}}
				/>
			)}
			<SignupStepNav
				onPrevious={props.onPrevious}
				justifyBetween={needsManualNext}
				next={needsManualNext ? { label: 'Volgende', onClick: props.onNext } : undefined}
			/>
		</div>
	);
}

function DetailsStep(props: {
	form: SignupFormFields;
	onFormChange: (form: SignupFormFields) => void;
	onPrevious: () => void;
	onNext: () => void;
}) {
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
			<h2 className="text-lg font-semibold">Jouw gegevens</h2>
			{error ? <Alert variant="error">{error}</Alert> : null}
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
	groups: GroupOption[];
	selectedGroupId: string | 'waitlist' | null;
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
	const rows = buildSignupOverviewRows({
		lessonTypeName: props.selectedType.name,
		isGroupLesson: props.selectedType.is_group_lesson,
		isWaitlist: props.selectedGroupId === 'waitlist',
		group: resolveSelectedSignupGroup(props.groups, props.selectedGroupId),
		option: props.selectedOption,
		form: props.form,
	});

	return (
		<form className="space-y-4" onSubmit={props.onSubmit}>
			<h2 className="text-lg font-semibold">Controleer je aanmelding</h2>
			<p className="text-sm text-muted-foreground">
				Klopt alles? Na het versturen sturen we een bevestigingslink naar je e-mail.
			</p>
			{props.error ? <Alert variant="error">{props.error}</Alert> : null}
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

function PublicSignupTypedStep(props: { step: 2 | 4; flow: PublicSignupFlowProps }) {
	const { step, flow } = props;
	if (!flow.selectedType) return null;
	if (step === 2) {
		return (
			<ChoiceStep
				selectedType={flow.selectedType}
				groups={flow.groups}
				selectedGroupId={flow.selectedGroupId}
				lessonTypeOptions={flow.lessonTypeOptions}
				selectedOption={flow.selectedOption}
				dateOfBirth={flow.form.date_of_birth || null}
				tariffOnDate={wizardDefaultStartDate()}
				onSelectGroupId={flow.onSelectGroupId}
				onSelectOption={flow.onSelectOption}
				onPrevious={() => flow.onStepChange(1)}
				onNext={() => flow.onStepChange(3)}
			/>
		);
	}
	return (
		<OverviewStep
			selectedType={flow.selectedType}
			groups={flow.groups}
			selectedGroupId={flow.selectedGroupId}
			selectedOption={flow.selectedOption}
			form={flow.form}
			error={flow.error}
			submitting={flow.submitting}
			captchaToken={flow.captchaToken}
			turnstileRef={flow.turnstileRef}
			onCaptchaToken={flow.onCaptchaToken}
			onPrevious={() => flow.onStepChange(3)}
			onSubmit={flow.onSubmit}
		/>
	);
}

function PublicSignupStepPanel(props: { step: 1 | 2 | 3 | 4; flow: PublicSignupFlowProps }) {
	const { step, flow } = props;
	if (step === 1) {
		return (
			<LessonTypeStep
				lessonTypes={flow.lessonTypes}
				selectedType={flow.selectedType}
				onSelectType={flow.onSelectType}
			/>
		);
	}
	if (step === 3) {
		return (
			<DetailsStep
				form={flow.form}
				onFormChange={flow.onFormChange}
				onPrevious={() => flow.onStepChange(2)}
				onNext={() => flow.onStepChange(4)}
			/>
		);
	}
	return <PublicSignupTypedStep step={step} flow={flow} />;
}

export function PublicSignupSteps(props: PublicSignupFlowProps) {
	const renderStep = resolvePublicSignupRenderStep(props.step, props.selectedType !== null);
	if (renderStep === null) return null;
	return <PublicSignupStepPanel step={renderStep} flow={props} />;
}
