import type { SignupRequestDetail } from '@/components/students/SignupRequestDialog';
import { Badge } from '@/components/ui/badge';
import { DetailField, DetailFields } from '@/components/ui/detail-field';
import { UserDisplay } from '@/components/ui/user-display';
import { formatDbDateLong } from '@/lib/date/date-format';
import {
	type SignupApplicantProfile,
	signupApplicantDisplayProfile,
} from '@/lib/signup-requests/signupRequestEnrichmentHelpers';
import { SIGNUP_REQUEST_STATUS_LABELS } from '@/lib/signup-requests/signupRequestStatuses';
import {
	hasSignupRequestParentInfo,
	resolveSignupRequestStatusVariant,
} from '@/lib/students/signupRequestDialogHelpers';

function SignupRequestStatusHeader({ request }: { request: SignupRequestDetail }) {
	const statusVariant = resolveSignupRequestStatusVariant(request.status);
	return (
		<div className="flex items-center gap-2">
			<Badge variant={statusVariant}>{SIGNUP_REQUEST_STATUS_LABELS[request.status]}</Badge>
			{request.processed_at && (
				<span className="text-xs text-muted-foreground">
					Verwerkt op {formatDbDateLong(request.processed_at)}
				</span>
			)}
		</div>
	);
}

type SignupRequestDialogRequest = SignupRequestDetail & {
	applicant?: SignupApplicantProfile | null;
};

function SignupRequestMainFields({ request }: { request: SignupRequestDialogRequest }) {
	return (
		<DetailFields>
			<div className="col-span-2">
				<UserDisplay profile={signupApplicantDisplayProfile(request)} showEmail />
			</div>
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

export function SignupRequestDialogBody({ request }: { request: SignupRequestDialogRequest }) {
	return (
		<div className="space-y-4 py-2">
			<SignupRequestStatusHeader request={request} />
			<SignupRequestMainFields request={request} />
			<SignupRequestParentSection request={request} />
			<SignupRequestNotesSection request={request} />
		</div>
	);
}
