import { useState } from 'react';
import { LuPencil } from 'react-icons/lu';
import { useAppSettingsContext } from '@/components/AppSettingsProvider';
import { LessonScheduleSummary } from '@/components/agenda/LessonScheduleSummary';
import { AgreementLessonOptionEditDialog } from '@/components/agreements/AgreementLessonOptionEditDialog';
import { AgreementPeriodEditDialog } from '@/components/agreements/AgreementPeriodEditDialog';
import { AgreementTeacherSlotEditDialog } from '@/components/agreements/AgreementTeacherSlotEditDialog';
import { formatLessonPrice } from '@/components/agreements/confirmStepHelpers';
import { Button } from '@/components/ui/button';
import { DetailField, DetailFields } from '@/components/ui/detail-field';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { UserDisplay } from '@/components/ui/user-display';
import {
	agreementLessonOptionEditBlockedReason,
	canInlineEditAgreementFields,
	canInlineEditAgreementLessonOption,
} from '@/lib/agreements/agreementDetailEditHelpers';
import { mapConfirmSelectedLessonTypeValues } from '@/lib/agreements/confirmStepSummaryRowsHelpers';
import { AGE_TARIFF_LABELS, pickAgeTariff } from '@/lib/billing/ageTariff';
import { formatDbDateToUi } from '@/lib/date/date-format';
import { frequencyLabels } from '@/lib/frequencies';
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

function formatAgreementPeriodLabel(startDate: string, endDate: string | null): string {
	const startLabel = startDate ? formatDbDateToUi(startDate) : '-';
	const endLabel = endDate?.trim() ? formatDbDateToUi(endDate) : 'Geen';
	return `${startLabel} t/m ${endLabel}`;
}

function formatAgreementLessonTypeLabel(lessonType: WizardLessonTypeInfo): string {
	const values = mapConfirmSelectedLessonTypeValues(lessonType);
	const frequencyLabel = values.frequency ? frequencyLabels[values.frequency] : null;
	if (!values.lessonTypeName || !frequencyLabel) return '-';
	return `${values.lessonTypeName} (${frequencyLabel})`;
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
}

export function AgreementOverviewPanel({
	agreement,
	roomName,
	agendaFocus,
	isPrivileged,
	onAgreementUpdated,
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
	const ageTariff = pickAgeTariff(
		agreement.student.date_of_birth,
		agreement.start_date,
		settings.vat.age_threshold_years,
	);

	return (
		<>
			<div className="rounded-lg border px-4">
				<DetailFields columns={1} divided>
					<DetailField label="Leerling">
						<UserDisplay kind="student" profile={student} showEmail />
					</DetailField>
					<DetailField
						label="Lestype"
						actions={overviewLessonOptionEditAction(isPrivileged, agreement, () =>
							setOptionDialogOpen(true),
						)}
					>
						{formatAgreementLessonTypeLabel(lessonType)}
					</DetailField>
					<DetailField label="Prijs">
						<span className="inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
							<span>{formatLessonPrice(lessonTypeValues.pricePerLesson)}</span>
							<span className="text-xs text-muted-foreground">{AGE_TARIFF_LABELS[ageTariff]}</span>
						</span>
					</DetailField>
					<DetailField
						label="Periode"
						actions={overviewEditAction(canEditFields, () => setPeriodDialogOpen(true))}
					>
						{formatAgreementPeriodLabel(agreement.start_date, agreement.end_date)}
					</DetailField>
					<LessonScheduleSummary
						teacher={teacher}
						teacherUserId={agreement.teacher_user_id}
						scheduleFieldLabel="Tijdslot"
						scheduleLabel={scheduleLabel}
						durationMinutes={agreement.duration_minutes}
						roomName={roomName}
						agendaFocus={agendaFocus}
						teacherActions={overviewEditAction(canEditFields, () => setTeacherDialogOpen(true))}
					/>
				</DetailFields>
			</div>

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
