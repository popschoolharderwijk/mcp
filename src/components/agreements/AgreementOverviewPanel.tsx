import { useState } from 'react';
import { LuPencil } from 'react-icons/lu';
import { toast } from 'sonner';
import { useAppSettingsContext } from '@/components/AppSettingsProvider';
import { LessonScheduleSummary } from '@/components/agenda/LessonScheduleSummary';
import { AgreementLessonOptionEditDialog } from '@/components/agreements/AgreementLessonOptionEditDialog';
import { AgreementOverviewSummary } from '@/components/agreements/AgreementOverviewSummary';
import { AgreementPeriodEditDialog } from '@/components/agreements/AgreementPeriodEditDialog';
import { AgreementTeacherSlotEditDialog } from '@/components/agreements/AgreementTeacherSlotEditDialog';
import { Button } from '@/components/ui/button';
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { supabase } from '@/integrations/supabase/client';
import {
	agreementLessonOptionEditBlockedReason,
	canInlineEditAgreementFields,
	canInlineEditAgreementLessonOption,
	canInlineEditAgreementPeriod,
} from '@/lib/agreements/agreementDetailEditHelpers';
import {
	CANCEL_AGREEMENT_FALLBACK,
	formatAgreementCancellationLabel,
	formatAgreementLessonTypeLabel,
	formatAgreementPeriodLabel,
	resolveCancelAgreementInvokeResult,
} from '@/lib/agreements/agreementOverviewHelpers';
import { computeCancellationEffectiveDate } from '@/lib/agreements/commitmentHelpers';
import { mapConfirmSelectedLessonTypeValues } from '@/lib/agreements/confirmStepSummaryRowsHelpers';
import { getInvokeErrorMessage } from '@/lib/auth/invokeError';
import { AGE_TARIFF_LABELS, pickAgeTariff } from '@/lib/billing/ageTariff';
import { formatDateToDb, formatDbDateToUi, now } from '@/lib/date/date-format';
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
}

function resolveCancelPreviewEffectiveDate(
	agreement: AgreementTableRow,
	noticeDays: number,
	schoolYear: { start_month: number; end_month: number },
): string | null {
	if (agreement.commitment_end == null) return null;
	return computeCancellationEffectiveDate({
		today: formatDateToDb(now()),
		commitmentEnd: agreement.commitment_end,
		noticeDays,
		schoolYear,
		existingEndDate: agreement.end_date,
	});
}

async function confirmCancelAgreement(agreementId: string): Promise<string> {
	const { data, error } = await supabase.functions.invoke<{
		ok?: boolean;
		error?: string;
		cancellation_effective_date?: string;
		stripeUpdated?: boolean;
	}>('cancel-agreement', {
		body: { lesson_agreement_id: agreementId },
	});
	const invokeErrorMessage = error
		? await getInvokeErrorMessage(error, { fallback: CANCEL_AGREEMENT_FALLBACK })
		: null;
	const result = resolveCancelAgreementInvokeResult(data, invokeErrorMessage);
	if (result.ok === false) {
		toast.error('Fout bij opzeggen', { description: result.message });
		throw new Error(result.message);
	}
	return result.cancellation_effective_date;
}

function AgreementCancelControls({
	agreement,
	noticeDays,
	schoolYear,
	onCancelled,
}: {
	agreement: AgreementTableRow;
	noticeDays: number;
	schoolYear: { start_month: number; end_month: number };
	onCancelled: () => void;
}) {
	const [cancelOpen, setCancelOpen] = useState(false);
	if (agreement.cancellation_requested_at) return null;

	const previewEffectiveDate = resolveCancelPreviewEffectiveDate(agreement, noticeDays, schoolYear);
	const description = previewEffectiveDate ? (
		<>
			De overeenkomst stopt op <strong>{formatDbDateToUi(previewEffectiveDate)}</strong>. Tot die datum blijft
			lesgeld verschuldigd (opzegtermijn {noticeDays} dag(en)).
		</>
	) : (
		<>Weet je zeker dat je deze overeenkomst wilt opzeggen?</>
	);

	return (
		<>
			<div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
				<p className="text-sm text-muted-foreground">
					Opzeggen zet een einddatum volgens de minimale verbintenis, opzegtermijn en schooljaareinde.
				</p>
				<Button type="button" variant="outline" onClick={() => setCancelOpen(true)}>
					Opzeggen
				</Button>
			</div>
			<ConfirmDeleteDialog
				open={cancelOpen}
				onOpenChange={setCancelOpen}
				title="Overeenkomst opzeggen"
				description={description}
				confirmLabel="Bevestig opzegging"
				loadingLabel="Opzeggen..."
				onConfirm={async () => {
					const effectiveDate = await confirmCancelAgreement(agreement.id);
					toast.success(`Opgezegd per ${formatDbDateToUi(effectiveDate)}`);
					onCancelled();
				}}
			/>
		</>
	);
}

export function AgreementOverviewPanel({
	agreement,
	roomName,
	agendaFocus,
	isPrivileged,
	onAgreementUpdated,
	showSchedule = true,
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

			{isPrivileged ? (
				<div className="mt-4">
					<AgreementCancelControls
						agreement={agreement}
						noticeDays={settings.agreements.cancellation_notice_days}
						schoolYear={settings.school_year}
						onCancelled={onAgreementUpdated}
					/>
				</div>
			) : null}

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
