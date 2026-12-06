import type { SignupRequestDetail } from '@/components/students/SignupRequestDialog';
import { DetailField, DetailFields } from '@/components/ui/detail-field';
import { StatusIndicator } from '@/components/ui/status-indicator';
import { UserDisplay } from '@/components/ui/user-display';
import { formatDbDateLong } from '@/lib/date/date-format';
import {
	type SignupApplicantProfile,
	signupApplicantDisplayProfile,
} from '@/lib/signup-requests/signupRequestEnrichmentHelpers';
import { getSignupRequestStatusTone, SIGNUP_REQUEST_STATUS_LABELS } from '@/lib/signup-requests/signupRequestStatuses';
import { hasSignupRequestParentInfo } from '@/lib/students/signupRequestDialogHelpers';
import { formatTime } from '@/lib/time/time-format';

type SignupRequestDialogRequest = SignupRequestDetail & {
	applicant?: SignupApplicantProfile | null;
};

function SignupRequestStatusField({ request }: { request: SignupRequestDetail }) {
	return (
		<DetailField className="col-span-2" label="Status">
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

function SignupRequestMainFields({ request }: { request: SignupRequestDialogRequest }) {
	return (
		<DetailFields>
			<SignupRequestStatusField request={request} />
			<DetailField className="col-span-2" label="Aanmelder">
				<UserDisplay
					kind={request.applicant?.peekKind ?? 'user'}
					profile={signupApplicantDisplayProfile(request)}
					showEmail
				/>
			</DetailField>
			<DetailField label="Lessoort">{request.lesson_type_name}</DetailField>
			<DetailField label="Groep">{request.lesson_group_name}</DetailField>
			<DetailField label="Telefoon">{request.phone_number}</DetailField>
			<DetailField label="Geboortedatum">
				{request.date_of_birth ? formatDbDateLong(request.date_of_birth) : null}
			</DetailField>
		</DetailFields>
	);
}

function SignupRequestParentSection({ request }: { request: SignupRequestDetail }) {
	if (!hasSignupRequestParentInfo(request)) return null;
	return (
		<div className="border-t pt-4 space-y-4">
			<p className="text-sm font-medium">Ouder/voogd</p>
			<DetailFields>
				<DetailField label="Naam">{request.parent_name}</DetailField>
				<DetailField label="Email">{request.parent_email}</DetailField>
				<DetailField label="Telefoon">{request.parent_phone_number}</DetailField>
			</DetailFields>
		</div>
	);
}

function SignupRequestNotesSection({ request }: { request: SignupRequestDetail }) {
	if (!request.notes) return null;
	return (
		<div className="border-t pt-4">
			<DetailField label="Opmerkingen">
				<span className="whitespace-pre-line">{request.notes}</span>
			</DetailField>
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
				<DetailField className="col-span-2" label="Gegeven op">
					{formatDbDateLong(request.trial_given_at)}
				</DetailField>
			) : null}
			{request.trial_cancelled_at ? (
				<DetailField className="col-span-2" label="Geannuleerd op">
					{formatDbDateLong(request.trial_cancelled_at)}
				</DetailField>
			) : null}
		</>
	);
}

function SignupRequestTrialSection({ request }: { request: SignupRequestDialogRequest }) {
	if (!request.trial_id || !request.trial_scheduled_date) return null;
	return (
		<div className="border-t pt-4 space-y-4">
			<p className="text-sm font-medium">Proefles</p>
			<DetailFields>
				<DetailField label="Docent">{request.trial_teacher_name}</DetailField>
				<DetailField label="Datum">{formatDbDateLong(request.trial_scheduled_date)}</DetailField>
				<DetailField label="Tijd">
					{request.trial_scheduled_time ? formatTime(request.trial_scheduled_time) : null}
				</DetailField>
				<DetailField label="Duur">{formatTrialDurationLabel(request.trial_duration_minutes)}</DetailField>
				<SignupRequestTrialTimestampFields request={request} />
			</DetailFields>
		</div>
	);
}

export function SignupRequestDialogBody({ request }: { request: SignupRequestDialogRequest }) {
	return (
		<div className="space-y-4 py-2">
			<SignupRequestMainFields request={request} />
			<SignupRequestTrialSection request={request} />
			<SignupRequestParentSection request={request} />
			<SignupRequestNotesSection request={request} />
		</div>
	);
}
