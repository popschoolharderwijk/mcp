import { useState } from 'react';
import { LuPencil } from 'react-icons/lu';
import { useAppSettingsContext } from '@/components/AppSettingsProvider';
import { LessonScheduleSummary } from '@/components/agenda/LessonScheduleSummary';
import { AgreementLessonOptionEditDialog } from '@/components/agreements/AgreementLessonOptionEditDialog';
import { AgreementOverviewSummary } from '@/components/agreements/AgreementOverviewSummary';
import { AgreementPeriodEditDialog } from '@/components/agreements/AgreementPeriodEditDialog';
import { AgreementTeacherSlotEditDialog } from '@/components/agreements/AgreementTeacherSlotEditDialog';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import {
	agreementLessonOptionEditBlockedReason,
	canInlineEditAgreementFields,
	canInlineEditAgreementLessonOption,
	canInlineEditAgreementPeriod,
} from '@/lib/agreements/agreementDetailEditHelpers';
import {
	formatAgreementCancellationLabel,
	formatAgreementLessonTypeLabel,
	formatAgreementPeriodLabel,
} from '@/lib/agreements/agreementOverviewHelpers';
import { mapConfirmSelectedLessonTypeValues } from '@/lib/agreements/confirmStepSummaryRowsHelpers';
import { AGE_TARIFF_LABELS, pickAgeTariff } from '@/lib/billing/ageTariff';
import { formatRecurringLessonSlotLabel } from '@/lib/lessons/lessonScheduleSummaryHelpers';
import type { AgreementAgendaFocus } from '@/pages/agreementWizardLoaders';
import type { AgreementTableRow, WizardLessonTypeInfo } from '@/types/lesson-agreements';
import type { UserOptional } from '@/types/users';

function mapAgreementStudent(agreement: AgreementTableRow): UserOptional {
	return {
		user_id: agreement.student_user_id,
		first_name: agreement.student.first_name,
		last_name: agreement.student.last_name,
		email: agreement.student.email,
		avatar_url: agreement.student.avatar_url,
		phone_number: null,
	};
}

function mapAgreementLessonType(agreement: AgreementTableRow): WizardLessonTypeInfo {
	return {
		id: agreement.lesson_type.id,
		name: agreement.lesson_type.name,
		icon: agreement.lesson_type.icon,
		color: agreement.lesson_type.color,
		frequency: agreement.frequency,
		duration_minutes: agreement.duration_minutes,
		price_per_lesson: agreement.price_per_lesson,
	};
}

function mapAgreementTeacherProfile(agreement: AgreementTableRow): UserOptional {
	return {
		user_id: agreement.teacher_user_id,
		first_name: agreement.teacher.first_name,
		last_name: agreement.teacher.last_name,
		email: agreement.teacher.email,
		avatar_url: agreement.teacher.avatar_url,
		phone_number: null,
	};
}

function OverviewEditButton({ onClick, disabledReason }: { onClick?: () => void; disabledReason?: string }) {
	const blocked = Boolean(disabledReason);
	const button = (
		<Button
			type="button"
			variant="outline"
			size="sm"
			aria-disabled={blocked || undefined}
			className={blocked ? 'opacity-50' : undefined}
			onClick={(event) => {
				if (blocked) {
					event.preventDefault();
					return;
				}
				onClick?.();
			}}
			onKeyDown={(event) => {
				if (!blocked) return;
				if (event.key !== 'Enter' && event.key !== ' ') return;
				event.preventDefault();
			}}
		>
			<LuPencil className="mr-2 h-4 w-4" />
			Bewerken
		</Button>
	);
	if (!disabledReason) return button;
	return (
		<TooltipProvider delayDuration={0}>
			<Tooltip>
				<TooltipTrigger asChild>{button}</TooltipTrigger>
				<TooltipContent>
					<p>{disabledReason}</p>
				</TooltipContent>
			</Tooltip>
		</TooltipProvider>
	);
}

function overviewEditAction(canEdit: boolean, onClick: () => void) {
	if (!canEdit) return undefined;
	return <OverviewEditButton onClick={onClick} />;
}

function overviewLessonOptionEditAction(
	isPrivileged: boolean,
	agreement: Pick<AgreementTableRow, 'duo_pair_id' | 'lesson_group_id' | 'stripe_schedule_id'>,
	onClick: () => void,
) {
	if (!isPrivileged) return undefined;
	if (canInlineEditAgreementLessonOption(agreement, isPrivileged)) {
		return <OverviewEditButton onClick={onClick} />;
	}
	const disabledReason = agreementLessonOptionEditBlockedReason(agreement);
	if (!disabledReason) return undefined;
	return <OverviewEditButton disabledReason={disabledReason} />;
}

function AgreementOverviewEditDialogs(props: {
	agreement: AgreementTableRow;
	roomName: string | null;
	optionDialogOpen: boolean;
	periodDialogOpen: boolean;
	teacherDialogOpen: boolean;
	setOptionDialogOpen: (open: boolean) => void;
	setPeriodDialogOpen: (open: boolean) => void;
	setTeacherDialogOpen: (open: boolean) => void;
	onAgreementUpdated: () => void;
}) {
	return (
		<>
			<AgreementLessonOptionEditDialog
				open={props.optionDialogOpen}
				agreement={props.agreement}
				onOpenChange={props.setOptionDialogOpen}
				onSaved={props.onAgreementUpdated}
			/>
			<AgreementPeriodEditDialog
				open={props.periodDialogOpen}
				agreement={props.agreement}
				onOpenChange={props.setPeriodDialogOpen}
				onSaved={props.onAgreementUpdated}
			/>
			<AgreementTeacherSlotEditDialog
				open={props.teacherDialogOpen}
				agreement={props.agreement}
				roomName={props.roomName}
				onOpenChange={props.setTeacherDialogOpen}
				onSaved={props.onAgreementUpdated}
			/>
		</>
	);
}

interface AgreementOverviewPanelProps {
	agreement: AgreementTableRow;
	roomName: string | null;
	agendaFocus: AgreementAgendaFocus | null;
	isPrivileged: boolean;
	onAgreementUpdated: () => void;
	/** When false, hide teacher + slot/duration/location (default true). */
	showSchedule?: boolean;
	/** Whose agenda to open from the schedule label; null disables focus. Defaults to teacher. */
	agendaFocusUserId?: string | null;
	/** When false, teacher name is not clickable. Default true. */
	teacherInteractive?: boolean;
}

export function AgreementOverviewPanel({
	agreement,
	roomName,
	agendaFocus,
	isPrivileged,
	onAgreementUpdated,
	showSchedule = true,
	agendaFocusUserId,
	teacherInteractive = true,
}: AgreementOverviewPanelProps) {
	const { settings } = useAppSettingsContext();
	const [optionDialogOpen, setOptionDialogOpen] = useState(false);
	const [periodDialogOpen, setPeriodDialogOpen] = useState(false);
	const [teacherDialogOpen, setTeacherDialogOpen] = useState(false);

	const student = mapAgreementStudent(agreement);
	const lessonType = mapAgreementLessonType(agreement);
	const teacher = mapAgreementTeacherProfile(agreement);
	const scheduleLabel = formatRecurringLessonSlotLabel(agreement.day_of_week, agreement.start_time);
	const lessonTypeValues = mapConfirmSelectedLessonTypeValues(lessonType);
	const canEditFields = canInlineEditAgreementFields(agreement, isPrivileged);
	const canEditPeriod = canInlineEditAgreementPeriod(agreement, isPrivileged);
	const ageTariff = pickAgeTariff(
		agreement.student.date_of_birth,
		agreement.start_date,
		settings.vat.age_threshold_years,
	);
	const cancellationLabel = formatAgreementCancellationLabel(agreement.cancellation_effective_date);

	return (
		<>
			<AgreementOverviewSummary
				student={student}
				studentInteractive
				lessonTypeLabel={formatAgreementLessonTypeLabel({
					name: lessonType.name,
					durationMinutes: lessonType.duration_minutes,
					frequency: lessonType.frequency,
				})}
				lessonTypeActions={overviewLessonOptionEditAction(isPrivileged, agreement, () =>
					setOptionDialogOpen(true),
				)}
				pricePerLessonEuros={lessonTypeValues.pricePerLesson}
				ageTariffLabel={AGE_TARIFF_LABELS[ageTariff]}
				periodLabel={
					cancellationLabel
						? `${formatAgreementPeriodLabel(agreement.start_date, agreement.end_date)} · ${cancellationLabel}`
						: formatAgreementPeriodLabel(agreement.start_date, agreement.end_date)
				}
				periodActions={overviewEditAction(canEditPeriod, () => setPeriodDialogOpen(true))}
				schedule={
					showSchedule ? (
						<LessonScheduleSummary
							teacher={teacher}
							teacherUserId={agreement.teacher_user_id}
							agendaUserId={agendaFocusUserId}
							teacherInteractive={teacherInteractive}
							scheduleFieldLabel="Tijdslot"
							scheduleLabel={scheduleLabel}
							durationMinutes={agreement.duration_minutes}
							roomName={roomName}
							agendaFocus={agendaFocus}
							teacherActions={overviewEditAction(canEditFields, () => setTeacherDialogOpen(true))}
						/>
					) : null
				}
			/>

			<AgreementOverviewEditDialogs
				agreement={agreement}
				roomName={roomName}
				optionDialogOpen={optionDialogOpen}
				periodDialogOpen={periodDialogOpen}
				teacherDialogOpen={teacherDialogOpen}
				setOptionDialogOpen={setOptionDialogOpen}
				setPeriodDialogOpen={setPeriodDialogOpen}
				setTeacherDialogOpen={setTeacherDialogOpen}
				onAgreementUpdated={onAgreementUpdated}
			/>
		</>
	);
}
