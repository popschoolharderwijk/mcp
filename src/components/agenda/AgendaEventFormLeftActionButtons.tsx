import { LuBan, LuCalendarCheck, LuTrash2 } from 'react-icons/lu';
import { Button } from '@/components/ui/button';
import { STATUS_TONE_OUTLINE_CLASS } from '@/components/ui/status-indicator';
import { getAsyncActionLabel } from '@/lib/agenda/agendaEventFormFooterHelpers';
import { getSignupRequestStatusTone } from '@/lib/signup-requests/signupRequestStatuses';

interface AgendaEventLeftActionButtonProps {
	disabled: boolean;
	onClick: () => void;
}

export function AgendaEventDeleteAction({ disabled, onClick }: AgendaEventLeftActionButtonProps) {
	return (
		<Button
			type="button"
			variant="outline"
			className={STATUS_TONE_OUTLINE_CLASS.destructive}
			onClick={onClick}
			disabled={disabled}
		>
			<LuTrash2 className="h-4 w-4 mr-2" />
			Verwijderen
		</Button>
	);
}

export function AgendaEventCancelLessonAction({
	disabled,
	isCancelling,
	onClick,
}: AgendaEventLeftActionButtonProps & { isCancelling: boolean }) {
	return (
		<Button
			type="button"
			variant="outline"
			className={STATUS_TONE_OUTLINE_CLASS.destructive}
			onClick={onClick}
			disabled={disabled}
		>
			<LuBan className="h-4 w-4 mr-2" />
			{getAsyncActionLabel(isCancelling, 'Les annuleren')}
		</Button>
	);
}

export function AgendaEventRestoreLessonAction({
	disabled,
	isCancelling,
	onClick,
}: AgendaEventLeftActionButtonProps & { isCancelling: boolean }) {
	return (
		<Button type="button" variant="outline" onClick={onClick} disabled={disabled}>
			{getAsyncActionLabel(isCancelling, 'Les herstellen')}
		</Button>
	);
}

export function AgendaEventMarkTrialGivenAction({
	disabled,
	isMarkingTrialGiven,
	onClick,
}: AgendaEventLeftActionButtonProps & { isMarkingTrialGiven: boolean }) {
	return (
		<Button
			type="button"
			variant="outline"
			className={STATUS_TONE_OUTLINE_CLASS[getSignupRequestStatusTone('trial_given')]}
			onClick={onClick}
			disabled={disabled}
		>
			<LuCalendarCheck className="h-4 w-4 mr-2" />
			{getAsyncActionLabel(isMarkingTrialGiven, 'Markeer als gegeven')}
		</Button>
	);
}
