import { useState } from 'react';
import { LuPencil } from 'react-icons/lu';
import { LessonScheduleSummary } from '@/components/agenda/LessonScheduleSummary';
import { AgreementLessonOptionEditDialog } from '@/components/agreements/AgreementLessonOptionEditDialog';
import { AgreementPeriodEditDialog } from '@/components/agreements/AgreementPeriodEditDialog';
import { AgreementTeacherSlotEditDialog } from '@/components/agreements/AgreementTeacherSlotEditDialog';
import { formatLessonPrice } from '@/components/agreements/confirmStepHelpers';
import { Button } from '@/components/ui/button';
import { DetailField, DetailFields } from '@/components/ui/detail-field';
import { UserDisplay } from '@/components/ui/user-display';
import {
	canInlineEditAgreementFields,
	canInlineEditAgreementLessonOption,
} from '@/lib/agreements/agreementDetailEditHelpers';
import { mapConfirmSelectedLessonTypeValues } from '@/lib/agreements/confirmStepSummaryRowsHelpers';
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

function OverviewEditButton({ onClick }: { onClick: () => void }) {
	return (
		<Button type="button" variant="outline" size="sm" onClick={onClick}>
			<LuPencil className="mr-2 h-4 w-4" />
			Bewerken
		</Button>
	);
}

function overviewEditAction(canEdit: boolean, onClick: () => void) {
	if (!canEdit) return undefined;
	return <OverviewEditButton onClick={onClick} />;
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
	const [optionDialogOpen, setOptionDialogOpen] = useState(false);
	const [periodDialogOpen, setPeriodDialogOpen] = useState(false);
	const [teacherDialogOpen, setTeacherDialogOpen] = useState(false);

	const student = mapAgreementStudent(agreement);
	const lessonType = mapAgreementLessonType(agreement);
	const teacher = mapAgreementTeacherProfile(agreement);
	const scheduleLabel = formatRecurringLessonSlotLabel(agreement.day_of_week, agreement.start_time);
	const lessonTypeValues = mapConfirmSelectedLessonTypeValues(lessonType);
	const canEditFields = canInlineEditAgreementFields(agreement, isPrivileged);
	const canEditLessonOption = canInlineEditAgreementLessonOption(agreement, isPrivileged);

	return (
		<>
			<div className="rounded-lg border px-4">
				<DetailFields columns={1} divided>
					<DetailField label="Leerling">
						<UserDisplay kind="student" profile={student} showEmail />
					</DetailField>
					<DetailField
						label="Lessoort"
						actions={overviewEditAction(canEditLessonOption, () => setOptionDialogOpen(true))}
					>
						{formatAgreementLessonTypeLabel(lessonType)}
					</DetailField>
					<DetailField label="Prijs">{formatLessonPrice(lessonTypeValues.pricePerLesson)}</DetailField>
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
