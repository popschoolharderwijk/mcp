import { ConfirmStepRow } from '@/components/agreements/ConfirmStepRow';
import {
	ConfirmPeriodDisplayRow,
	ConfirmRoomDisplayRow,
	ConfirmSelectedLessonTypeRows,
	ConfirmSlotDisplayRow,
	ConfirmTeacherDisplayRow,
} from '@/components/agreements/confirmStepSummaryRows';
import { UserDisplay } from '@/components/ui/user-display';
import type { SlotWithStatus } from '@/lib/agreementSlots';
import type { WizardLessonTypeInfo, WizardTeacherInfo } from '@/types/lesson-agreements';
import type { User, UserOptional } from '@/types/users';

interface ConfirmStepPanelProps {
	selectedUser: User | null;
	selectedLessonType: WizardLessonTypeInfo | undefined;
	startDate: string;
	endDate: string;
	selectedTeacher: WizardTeacherInfo | undefined;
	effectiveSlot: SlotWithStatus | null;
}

function hasConfirmStepSelectedUser(selectedUser: UserOptional | null): selectedUser is UserOptional {
	return selectedUser !== null;
}

export function ConfirmStepPanel({
	selectedUser,
	selectedLessonType,
	startDate,
	endDate,
	selectedTeacher,
	effectiveSlot,
}: ConfirmStepPanelProps) {
	return (
		<div className="space-y-6">
			<div className="text-center mb-4">
				<h3 className="text-lg font-semibold">Overzicht</h3>
				<p className="text-sm text-muted-foreground">
					Bekijk de samenvatting en bevestig om de overeenkomst aan te maken.
				</p>
			</div>
			<div className="space-y-4 rounded-lg border p-4">
				<ConfirmStepRow label="Leerling">
					{hasConfirmStepSelectedUser(selectedUser) ? (
						<UserDisplay kind="student" profile={selectedUser} showEmail />
					) : (
						<p className="font-medium">-</p>
					)}
				</ConfirmStepRow>
				<ConfirmSelectedLessonTypeRows lessonType={selectedLessonType} />
				<ConfirmPeriodDisplayRow startDate={startDate} endDate={endDate} />
				<ConfirmTeacherDisplayRow teacher={selectedTeacher} />
				<ConfirmSlotDisplayRow slot={effectiveSlot} />
				<ConfirmRoomDisplayRow slot={effectiveSlot} />
			</div>
		</div>
	);
}
