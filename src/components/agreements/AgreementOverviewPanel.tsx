import { useState } from 'react';
import { LuPencil } from 'react-icons/lu';
import { LessonScheduleSummary } from '@/components/agenda/LessonScheduleSummary';
import { AgreementLessonOptionEditDialog } from '@/components/agreements/AgreementLessonOptionEditDialog';
import { AgreementPeriodEditDialog } from '@/components/agreements/AgreementPeriodEditDialog';
import { AgreementTeacherSlotEditDialog } from '@/components/agreements/AgreementTeacherSlotEditDialog';
import { ConfirmStepRow } from '@/components/agreements/ConfirmStepRow';
import { formatLessonPrice } from '@/components/agreements/confirmStepShared';
import { Button } from '@/components/ui/button';
import { UserDisplay } from '@/components/ui/user-display';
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

function AgreementOverviewEditableRow({ label, value, onEdit }: { label: string; value: string; onEdit: () => void }) {
	return (
		<div className="flex items-start justify-between gap-3 border-b border-border py-2">
			<div className="min-w-0 space-y-1">
				<span className="text-xs font-medium text-muted-foreground">{label}</span>
				<div className="text-sm">{value}</div>
			</div>
			<OverviewEditButton onClick={onEdit} />
		</div>
	);
}

function AgreementOverviewLessonTypeRows({
	lessonType,
	onEditOption,
}: {
	lessonType: WizardLessonTypeInfo;
	onEditOption: () => void;
}) {
	const values = mapConfirmSelectedLessonTypeValues(lessonType);
	const frequencyLabel = values.frequency ? frequencyLabels[values.frequency] : null;
	const lessonTypeLabel =
		values.lessonTypeName && frequencyLabel ? `${values.lessonTypeName} (${frequencyLabel})` : '-';
	return (
		<>
			<AgreementOverviewEditableRow label="Lessoort" value={lessonTypeLabel} onEdit={onEditOption} />
			<ConfirmStepRow label="Prijs" alwaysSame>
				<span>{formatLessonPrice(values.pricePerLesson)}</span>
			</ConfirmStepRow>
		</>
	);
}

function formatAgreementPeriodLabel(startDate: string, endDate: string | null): string {
	const startLabel = startDate ? formatDbDateToUi(startDate) : '-';
	const endLabel = endDate?.trim() ? formatDbDateToUi(endDate) : 'Geen';
	return `${startLabel} t/m ${endLabel}`;
}

interface AgreementOverviewPanelProps {
	agreement: AgreementTableRow;
	roomName: string | null;
	agendaFocus: AgreementAgendaFocus | null;
	onAgreementUpdated: () => void;
}

export function AgreementOverviewPanel({
	agreement,
	roomName,
	agendaFocus,
	onAgreementUpdated,
}: AgreementOverviewPanelProps) {
	const [optionDialogOpen, setOptionDialogOpen] = useState(false);
	const [periodDialogOpen, setPeriodDialogOpen] = useState(false);
	const [teacherDialogOpen, setTeacherDialogOpen] = useState(false);

	const student = mapAgreementStudent(agreement);
	const lessonType = mapAgreementLessonType(agreement);
	const teacher = mapAgreementTeacherProfile(agreement);
	const scheduleLabel = formatRecurringLessonSlotLabel(agreement.day_of_week, agreement.start_time);

	return (
		<>
			<div className="space-y-4 rounded-lg border p-4">
				<ConfirmStepRow label="Leerling">
					<UserDisplay kind="student" profile={student} showEmail />
				</ConfirmStepRow>
				<AgreementOverviewLessonTypeRows
					lessonType={lessonType}
					onEditOption={() => setOptionDialogOpen(true)}
				/>
				<AgreementOverviewEditableRow
					label="Periode"
					value={formatAgreementPeriodLabel(agreement.start_date, agreement.end_date)}
					onEdit={() => setPeriodDialogOpen(true)}
				/>
				<div className="border-b border-border py-2 last:border-0">
					<LessonScheduleSummary
						teacher={teacher}
						teacherUserId={agreement.teacher_user_id}
						scheduleFieldLabel="Tijdslot"
						scheduleLabel={scheduleLabel}
						durationMinutes={agreement.duration_minutes}
						roomName={roomName}
						agendaFocus={agendaFocus}
						teacherActions={<OverviewEditButton onClick={() => setTeacherDialogOpen(true)} />}
					/>
				</div>
			</div>

			<AgreementLessonOptionEditDialog
				open={optionDialogOpen}
				agreement={agreement}
				onOpenChange={setOptionDialogOpen}
				onSaved={onAgreementUpdated}
			/>
			<AgreementPeriodEditDialog
				open={periodDialogOpen}
				agreement={agreement}
				onOpenChange={setPeriodDialogOpen}
				onSaved={onAgreementUpdated}
			/>
			<AgreementTeacherSlotEditDialog
				open={teacherDialogOpen}
				agreement={agreement}
				roomName={roomName}
				onOpenChange={setTeacherDialogOpen}
				onSaved={onAgreementUpdated}
			/>
		</>
	);
}
