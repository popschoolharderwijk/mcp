import { useState } from 'react';
import { LuCheck, LuX } from 'react-icons/lu';
import { Button } from '@/components/ui/button';
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog';
import { DetailField, DetailFields } from '@/components/ui/detail-field';
import { MailtoTextLink, TelTextLink } from '@/components/ui/mailto-email-field';
import { StatusIndicator } from '@/components/ui/status-indicator';
import { UserDisplayStatic } from '@/components/ui/user-display';
import type { MyTrialRow } from '@/hooks/useMyTrialPage';
import { formatDbDateLong } from '@/lib/date/date-format';
import type { SignupRequestStatus } from '@/lib/signup-requests/signupRequestStatuses';
import { getSignupRequestStatusTone, SIGNUP_REQUEST_STATUS_LABELS } from '@/lib/signup-requests/signupRequestStatuses';
import { formatTime } from '@/lib/time/time-format';
import {
	shouldShowTrialAgreementRequestedMessage,
	shouldShowTrialCancelButton,
	shouldShowTrialDecisionButtons,
	type TrialDecision,
} from '@/lib/trial-lessons/myTrialHelpers';

interface MyTrialCardProps {
	trial: MyTrialRow;
	busyId: string | null;
	onDecide: (trialId: string, decision: TrialDecision) => void;
	onCancel: (trialId: string) => Promise<void>;
}

function trialLessonTitle(lessonTypeName: string | null): string {
	if (lessonTypeName) return lessonTypeName;
	return 'Proefles';
}

function teacherHasContact(email: string, phoneNumber: string | null): boolean {
	return Boolean(email.trim() || phoneNumber?.trim());
}

function MyTrialTeacherContact({ email, phoneNumber }: { email: string; phoneNumber: string | null }) {
	if (!teacherHasContact(email, phoneNumber)) return null;
	return (
		<div className="space-y-1">
			<MailtoTextLink email={email} />
			<TelTextLink phoneNumber={phoneNumber} />
		</div>
	);
}

function MyTrialDecisionActions({
	trialId,
	busyId,
	onDecide,
}: {
	trialId: string;
	busyId: string | null;
	onDecide: (trialId: string, decision: TrialDecision) => void;
}) {
	return (
		<div className="space-y-2 pt-2 border-t">
			<p className="text-sm font-medium">Wil je doorgaan met lessen?</p>
			<div className="flex gap-2">
				<Button onClick={() => onDecide(trialId, 'confirm')} disabled={busyId === trialId}>
					<LuCheck className="h-4 w-4 mr-1" /> Ja, ik wil doorgaan
				</Button>
				<Button variant="outline" onClick={() => onDecide(trialId, 'decline')} disabled={busyId === trialId}>
					<LuX className="h-4 w-4 mr-1" /> Nee, bedankt
				</Button>
			</div>
		</div>
	);
}

function MyTrialCancelActions({
	trialId,
	busyId,
	onCancel,
}: {
	trialId: string;
	busyId: string | null;
	onCancel: (trialId: string) => Promise<void>;
}) {
	const [confirmOpen, setConfirmOpen] = useState(false);

	return (
		<>
			<div className="pt-2 border-t">
				<Button variant="outline" onClick={() => setConfirmOpen(true)} disabled={busyId === trialId}>
					Proefles en aanmelding annuleren
				</Button>
			</div>
			<ConfirmDeleteDialog
				open={confirmOpen}
				onOpenChange={setConfirmOpen}
				title="Proefles annuleren"
				description="Weet je zeker dat je deze proefles wilt annuleren? Je aanmelding wordt gestopt. Dit kan niet ongedaan worden gemaakt."
				confirmLabel="Proefles en aanmelding annuleren"
				loadingLabel="Annuleren..."
				onConfirm={() => onCancel(trialId)}
			/>
		</>
	);
}

function MyTrialAgreementRequestedMessage() {
	return (
		<p className="text-sm text-muted-foreground">
			Bedankt! De school maakt nu een overeenkomst voor je en stuurt je de betaaluitnodiging.
		</p>
	);
}

function MyTrialCardFooter({
	status,
	trialId,
	busyId,
	onDecide,
	onCancel,
}: {
	status: SignupRequestStatus;
	trialId: string;
	busyId: string | null;
	onDecide: (trialId: string, decision: TrialDecision) => void;
	onCancel: (trialId: string) => Promise<void>;
}) {
	if (shouldShowTrialCancelButton(status)) {
		return <MyTrialCancelActions trialId={trialId} busyId={busyId} onCancel={onCancel} />;
	}
	if (shouldShowTrialDecisionButtons(status)) {
		return <MyTrialDecisionActions trialId={trialId} busyId={busyId} onDecide={onDecide} />;
	}
	if (shouldShowTrialAgreementRequestedMessage(status)) {
		return <MyTrialAgreementRequestedMessage />;
	}
	return null;
}

export function MyTrialCard({ trial, busyId, onDecide, onCancel }: MyTrialCardProps) {
	return (
		<div className="rounded-lg border bg-card p-6 space-y-4">
			<div className="flex items-start justify-between gap-3">
				<div className="min-w-0 text-lg font-semibold">{trialLessonTitle(trial.lesson_type_name)}</div>
				<StatusIndicator
					tone={getSignupRequestStatusTone(trial.signup_status)}
					label={SIGNUP_REQUEST_STATUS_LABELS[trial.signup_status]}
				/>
			</div>

			<DetailFields>
				<DetailField className="col-span-2" label="Docent">
					<UserDisplayStatic profile={trial.teacher} />
				</DetailField>
				<DetailField className="col-span-2" label="Contact">
					{teacherHasContact(trial.teacher.email, trial.teacher.phone_number) ? (
						<MyTrialTeacherContact email={trial.teacher.email} phoneNumber={trial.teacher.phone_number} />
					) : null}
				</DetailField>
				<DetailField label="Datum">{formatDbDateLong(trial.scheduled_date)}</DetailField>
				<DetailField label="Tijd">{formatTime(trial.scheduled_start_time)}</DetailField>
				<DetailField label="Duur">{`${trial.duration_minutes} min`}</DetailField>
				<DetailField label="Locatie">{trial.room_name}</DetailField>
			</DetailFields>

			<MyTrialCardFooter
				status={trial.signup_status}
				trialId={trial.id}
				busyId={busyId}
				onDecide={onDecide}
				onCancel={onCancel}
			/>
		</div>
	);
}
