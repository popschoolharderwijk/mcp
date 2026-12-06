import { StatusIndicator } from '@/components/ui/status-indicator';
import { UserDisplayStatic } from '@/components/ui/user-display';
import { signupApplicantDisplayProfile } from '@/lib/signup-requests/signupRequestEnrichmentHelpers';
import { getSignupRequestStatusTone, SIGNUP_REQUEST_STATUS_LABELS } from '@/lib/signup-requests/signupRequestStatuses';
import type { SignupRequestRowBase } from '@/lib/signup-requests/signupRequestsPageHelpers';
import { SignupLessonTypeCellLines } from '@/lib/signup-requests/signupRequestsTableCellParts';
import {
	formatSignupTrialScheduledLine,
	getSignupLessonTypeCellContent,
} from '@/lib/signup-requests/signupRequestsTableFormatters';

interface SignupLessonTypeCellProps {
	row: SignupRequestRowBase;
}

export function SignupRequestLessonTypeCell({ row }: SignupLessonTypeCellProps) {
	const content = getSignupLessonTypeCellContent(row);
	return <SignupLessonTypeCellLines content={content} />;
}

interface SignupStatusCellProps {
	row: SignupRequestRowBase;
	formatDate: (value: string) => string;
	/** When false, only the status badge is shown (trials view already has date/teacher columns). */
	showTrialScheduleLine?: boolean;
}

export function SignupRequestStatusCell({ row, formatDate, showTrialScheduleLine = true }: SignupStatusCellProps) {
	const trialLine = showTrialScheduleLine ? formatSignupTrialScheduledLine(row, formatDate) : null;
	return (
		<div className="space-y-1">
			<StatusIndicator
				tone={getSignupRequestStatusTone(row.status)}
				label={SIGNUP_REQUEST_STATUS_LABELS[row.status]}
			/>
			{trialLine ? <div className="text-xs text-muted-foreground">{trialLine}</div> : null}
		</div>
	);
}

interface SignupNameCellProps {
	row: SignupRequestRowBase;
}

export function SignupRequestNameCell({ row }: SignupNameCellProps) {
	return <UserDisplayStatic profile={signupApplicantDisplayProfile(row)} showEmail />;
}
