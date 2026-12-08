import { LuCheck } from 'react-icons/lu';
import { AgendaFocusTrigger } from '@/components/agenda/AgendaFocusDialog';
import type { SignupRequestDetail } from '@/components/students/SignupRequestDialog';
import { DetailField, DetailFields } from '@/components/ui/detail-field';
import { MailtoTextLink } from '@/components/ui/mailto-email-field';
import { PhoneChatLinks } from '@/components/ui/phone-chat-links';
import { Separator } from '@/components/ui/separator';
import { StatusIndicator } from '@/components/ui/status-indicator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { UserDisplay } from '@/components/ui/user-display';
import { formatDbDateLong, formatDbDateYear } from '@/lib/date/date-format';
import {
	type SignupApplicantProfile,
	signupApplicantDisplayProfile,
	signupParentDisplayProfile,
} from '@/lib/signup-requests/signupRequestEnrichmentHelpers';
import { getSignupRequestStatusTone, SIGNUP_REQUEST_STATUS_LABELS } from '@/lib/signup-requests/signupRequestStatuses';
import { formatSignupTrialDateTimeLabel } from '@/lib/signup-requests/signupRequestsTableFormatters';
import { hasSignupRequestParentInfo } from '@/lib/students/signupRequestDialogHelpers';
import { formatTime } from '@/lib/time/time-format';

type SignupRequestDialogRequest = SignupRequestDetail & {
	applicant?: SignupApplicantProfile | null;
};

function SignupRequestStatusField({ request }: { request: SignupRequestDetail }) {
	return (
		<DetailField label="Status">
			<div className="flex flex-wrap items-center gap-2">
				<StatusIndicator
					tone={getSignupRequestStatusTone(request.status)}
					label={SIGNUP_REQUEST_STATUS_LABELS[request.status]}
				/>
				{request.processed_at ? (
					<span className="text-xs text-muted-foreground">
						Verwerkt op {formatDbDateLong(request.processed_at)}
					</span>
				) : null}
			</div>
		</DetailField>
	);
}

function SignupRequestPhoneValue({ phoneNumber }: { phoneNumber: string }) {
	return (
		<span className="inline-flex min-w-0 items-center gap-2">
			{phoneNumber}
			<PhoneChatLinks phoneNumber={phoneNumber} />
		</span>
	);
}

function SignupRequestOptionalPhone({ phoneNumber }: { phoneNumber: string | null | undefined }) {
	if (!phoneNumber) return null;
	return <SignupRequestPhoneValue phoneNumber={phoneNumber} />;
}

function SignupRequestPeopleWithoutParent({ request }: { request: SignupRequestDialogRequest }) {
	const profile = signupApplicantDisplayProfile(request);
	return (
		<DetailFields columns={1}>
			<DetailField label="Aanmelder">
				<UserDisplay kind={request.applicant?.peekKind ?? 'user'} profile={profile} />
			</DetailField>
			<DetailField label="E-mail">
				<MailtoTextLink email={profile.email} />
			</DetailField>
			<DetailField label="Telefoon">
				<SignupRequestOptionalPhone phoneNumber={request.phone_number} />
			</DetailField>
			<DetailField label="Geboortedatum">
				{request.date_of_birth ? formatDbDateYear(request.date_of_birth) : null}
			</DetailField>
		</DetailFields>
	);
}

function SignupRequestPeopleWithParent({ request }: { request: SignupRequestDialogRequest }) {
	const profile = signupApplicantDisplayProfile(request);
	const parentProfile = signupParentDisplayProfile(request);
	return (
		<DetailFields>
			<DetailField className="min-w-0" label="Aanmelder">
				<UserDisplay kind={request.applicant?.peekKind ?? 'user'} profile={profile} />
			</DetailField>
			<DetailField className="min-w-0" label="Ouder/voogd">
				<UserDisplay kind="user" profile={parentProfile} />
			</DetailField>
			<DetailField label="E-mail">
				<MailtoTextLink email={profile.email} />
			</DetailField>
			<DetailField label="E-mail">
				<MailtoTextLink email={request.parent_email} />
			</DetailField>
			<DetailField label="Telefoon">
				<SignupRequestOptionalPhone phoneNumber={request.phone_number} />
			</DetailField>
			<DetailField label="Telefoon">
				<SignupRequestOptionalPhone phoneNumber={request.parent_phone_number} />
			</DetailField>
			<DetailField label="Geboortedatum">
				{request.date_of_birth ? formatDbDateYear(request.date_of_birth) : null}
			</DetailField>
			<div aria-hidden="true" />
		</DetailFields>
	);
}

function SignupRequestPeopleFields({ request }: { request: SignupRequestDialogRequest }) {
	if (hasSignupRequestParentInfo(request)) {
		return <SignupRequestPeopleWithParent request={request} />;
	}
	return <SignupRequestPeopleWithoutParent request={request} />;
}

function SignupRequestSignupSection({ request }: { request: SignupRequestDetail }) {
	return (
		<div className="space-y-4">
			<DetailFields>
				<DetailField label="Lessoort">{request.lesson_type_name}</DetailField>
				<DetailField label="Groep">{request.lesson_group_name}</DetailField>
				<DetailField label="Opmerkingen">
					{request.notes ? <span className="whitespace-pre-line">{request.notes}</span> : null}
				</DetailField>
			</DetailFields>
		</div>
	);
}

function formatTrialDurationLabel(minutes: number | null | undefined): string | null {
	return minutes != null ? `${minutes} min` : null;
}

function SignupRequestTrialTimestampFields({ request }: { request: SignupRequestDialogRequest }) {
	return (
		<>
			{request.trial_given_at ? (
				<DetailField label="Gemarkeerd als gegeven op">{formatDbDateLong(request.trial_given_at)}</DetailField>
			) : null}
			{request.trial_cancelled_at ? (
				<DetailField label="Geannuleerd op">{formatDbDateLong(request.trial_cancelled_at)}</DetailField>
			) : null}
		</>
	);
}

function SignupRequestTrialDateTimeField({
	request,
	onAgendaChanged,
}: {
	request: SignupRequestDialogRequest;
	onAgendaChanged?: () => void;
}) {
	if (!request.trial_scheduled_date) return null;
	const label = formatSignupTrialDateTimeLabel(
		request.trial_scheduled_date,
		request.trial_scheduled_time,
		formatDbDateLong,
		formatTime,
	);
	const teacherUserId = request.trial_teacher?.user_id;
	if (!teacherUserId) {
		return <DetailField label="Datum en tijd">{label}</DetailField>;
	}
	return (
		<DetailField label="Datum en tijd">
			<AgendaFocusTrigger
				userId={teacherUserId}
				profile={request.trial_teacher}
				focusDate={request.trial_scheduled_date}
				focusStartTime={request.trial_scheduled_time}
				focusEventId={request.trial_agenda_event_id}
				focusTrialId={request.trial_id}
				onAgendaChanged={onAgendaChanged}
			>
				{label}
			</AgendaFocusTrigger>
		</DetailField>
	);
}

function hasSignupRequestTrialSchedule(request: SignupRequestDialogRequest): boolean {
	return Boolean(request.trial_id && request.trial_scheduled_date);
}

function hasActiveSignupRequestTrial(request: SignupRequestDialogRequest): boolean {
	return hasSignupRequestTrialSchedule(request) && request.trial_cancelled_at == null;
}

function SignupRequestTrialTabLabel({ request }: { request: SignupRequestDialogRequest }) {
	if (request.trial_given_at) {
		return (
			<span className="inline-flex items-center gap-1">
				Proefles
				<LuCheck className="h-3.5 w-3.5" aria-hidden="true" />
				<span className="sr-only">gegeven</span>
			</span>
		);
	}
	return <>Proefles ({hasActiveSignupRequestTrial(request) ? 1 : 0})</>;
}

function SignupRequestTrialSection({
	request,
	onAgendaChanged,
}: {
	request: SignupRequestDialogRequest;
	onAgendaChanged?: () => void;
}) {
	return (
		<div className="space-y-4">
			<DetailField label="Docent">
				{request.trial_teacher ? <UserDisplay kind="teacher" profile={request.trial_teacher} /> : null}
			</DetailField>
			<DetailFields columns={1} className="sm:grid-cols-3">
				<SignupRequestTrialDateTimeField request={request} onAgendaChanged={onAgendaChanged} />
				<DetailField label="Duur">{formatTrialDurationLabel(request.trial_duration_minutes)}</DetailField>
				<DetailField label="Locatie">{request.trial_room_name}</DetailField>
			</DetailFields>
			<DetailFields columns={1}>
				<SignupRequestTrialTimestampFields request={request} />
			</DetailFields>
		</div>
	);
}

function SignupRequestTrialEmptyState() {
	return <p className="text-sm text-muted-foreground">Nog geen proefles ingepland.</p>;
}

function SignupRequestTrialPanel({
	request,
	onAgendaChanged,
}: {
	request: SignupRequestDialogRequest;
	onAgendaChanged?: () => void;
}) {
	if (hasSignupRequestTrialSchedule(request)) {
		return <SignupRequestTrialSection request={request} onAgendaChanged={onAgendaChanged} />;
	}
	return <SignupRequestTrialEmptyState />;
}

/** Keep both panels in layout so dialog height (and centered Y) stays stable across tabs. */
const SIGNUP_REQUEST_TAB_PANEL_CLASS =
	'col-start-1 row-start-1 mt-0 data-[state=inactive]:pointer-events-none data-[state=inactive]:invisible data-[state=inactive]:!block';

export type SignupRequestDialogTab = 'signup' | 'trial';

function isSignupRequestDialogTab(value: string): value is SignupRequestDialogTab {
	return value === 'signup' || value === 'trial';
}

export function SignupRequestDialogBody({
	request,
	onAgendaChanged,
	tab = 'signup',
	onTabChange,
}: {
	request: SignupRequestDialogRequest;
	onAgendaChanged?: () => void;
	tab?: SignupRequestDialogTab;
	onTabChange?: (tab: SignupRequestDialogTab) => void;
}) {
	return (
		<Tabs
			value={tab}
			onValueChange={(value) => {
				if (isSignupRequestDialogTab(value)) onTabChange?.(value);
			}}
			className="space-y-4 py-2"
		>
			<TabsList aria-label="Aanmelding details">
				<TabsTrigger value="signup">Aanmelding</TabsTrigger>
				<TabsTrigger value="trial">
					<SignupRequestTrialTabLabel request={request} />
				</TabsTrigger>
			</TabsList>
			<div className="grid">
				<TabsContent value="signup" forceMount className={SIGNUP_REQUEST_TAB_PANEL_CLASS}>
					<div className="space-y-4">
						<SignupRequestStatusField request={request} />
						<SignupRequestPeopleFields request={request} />
						<Separator />
						<SignupRequestSignupSection request={request} />
					</div>
				</TabsContent>
				<TabsContent value="trial" forceMount className={SIGNUP_REQUEST_TAB_PANEL_CLASS}>
					<SignupRequestTrialPanel request={request} onAgendaChanged={onAgendaChanged} />
				</TabsContent>
			</div>
		</Tabs>
	);
}
