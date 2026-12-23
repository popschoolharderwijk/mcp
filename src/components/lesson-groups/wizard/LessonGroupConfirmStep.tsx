import type { LessonGroupWizardState } from '@/components/lesson-groups/wizard/useLessonGroupWizard';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { LessonTypeBadge } from '@/components/ui/lesson-type-badge';
import { UserDisplay } from '@/components/ui/user-display';
import { formatDbDateToUi } from '@/lib/date/date-format';
import {
	formatLessonGroupPeriodText,
	formatLessonGroupPriceText,
	formatLessonGroupScheduleText,
	resolveLessonGroupMembersDisplay,
	resolveLessonGroupTeacherProfile,
} from '@/lib/lesson-groups/lessonGroupConfirmStepHelpers';
import { classCapacityLabel } from '@/types/lesson-agreements';

interface LessonGroupConfirmStepProps {
	wizard: LessonGroupWizardState;
}

function ConfirmRow({ label, value }: { label: string; value: React.ReactNode }) {
	return (
		<div className="flex flex-col gap-1 border-b border-border py-2 last:border-0">
			<span className="text-xs font-medium text-muted-foreground">{label}</span>
			<div className="text-sm">{value}</div>
		</div>
	);
}

function LessonGroupMembersSummary({ memberCount }: { memberCount: number }) {
	const membersDisplay = resolveLessonGroupMembersDisplay(memberCount);
	if (membersDisplay.kind === 'empty') {
		return <span className="text-muted-foreground">{membersDisplay.label}</span>;
	}
	return <Badge variant="secondary">{membersDisplay.label}</Badge>;
}

function LessonGroupTeacherSummary({ wizard }: { wizard: LessonGroupWizardState }) {
	const teacherProfile = resolveLessonGroupTeacherProfile(wizard.selectedTeacher);
	if (!teacherProfile) return <>-</>;
	return <UserDisplay kind="teacher" profile={teacherProfile} showEmail />;
}

function LessonGroupLessonTypeValue({ wizard }: { wizard: LessonGroupWizardState }) {
	if (!wizard.selectedLessonType) return '-';
	return <LessonTypeBadge lessonType={wizard.selectedLessonType} />;
}

function LessonGroupOfferingNameValue({ wizard }: { wizard: LessonGroupWizardState }) {
	if (!wizard.selectedOffering) return '-';
	return wizard.selectedOffering.name;
}

function LessonGroupOfferingCapacityValue({ wizard }: { wizard: LessonGroupWizardState }) {
	if (!wizard.selectedOffering) return '-';
	return classCapacityLabel(wizard.selectedOffering.max_participants);
}

function LessonGroupRoomValue({ wizard }: { wizard: LessonGroupWizardState }) {
	const room = wizard.rooms.find((row) => row.id === wizard.form.roomId);
	if (!room) return 'Geen lokaal';
	return room.name;
}

export function LessonGroupConfirmStep({ wizard }: LessonGroupConfirmStepProps) {
	const { form } = wizard;
	const scheduleText = formatLessonGroupScheduleText(form.slot, form.durationMinutes, form.frequency);
	const periodText = formatLessonGroupPeriodText(form.startDate, form.endDate || null, formatDbDateToUi);
	const priceText = formatLessonGroupPriceText(form.priceYouthCents, form.priceAdultCents);

	return (
		<div className="space-y-4">
			<Card>
				<CardContent className="space-y-3 p-4 text-sm">
					<ConfirmRow label="Lestype" value={<LessonGroupLessonTypeValue wizard={wizard} />} />
					<ConfirmRow label="Lesvorm" value={<LessonGroupOfferingNameValue wizard={wizard} />} />
					<ConfirmRow label="Vorm" value={<LessonGroupOfferingCapacityValue wizard={wizard} />} />
					<ConfirmRow label="Schema" value={<span>{scheduleText}</span>} />
					<ConfirmRow label="Periode" value={periodText} />
					<ConfirmRow label="Docent" value={<LessonGroupTeacherSummary wizard={wizard} />} />
					<ConfirmRow label="Lokaal" value={<LessonGroupRoomValue wizard={wizard} />} />
					<ConfirmRow label="Tarief" value={priceText} />
					<ConfirmRow
						label={`Leerlingen (${form.memberIds.length})`}
						value={<LessonGroupMembersSummary memberCount={form.memberIds.length} />}
					/>
				</CardContent>
			</Card>
			<p className="text-xs text-muted-foreground">
				De klas start in vorming. Agenda en betaling volgen pas als het minimum aantal deelnemers is bereikt.
			</p>
		</div>
	);
}
