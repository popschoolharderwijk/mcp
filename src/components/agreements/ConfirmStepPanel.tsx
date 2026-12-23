import { useAppSettingsContext } from '@/components/AppSettingsProvider';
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
	selectedStudents?: User[];
	selectedOfferingName?: string;
	selectedLessonType: WizardLessonTypeInfo | undefined;
	startDate: string;
	endDate: string;
	selectedTeacher: WizardTeacherInfo | undefined;
	effectiveSlot: SlotWithStatus | null;
	roomName?: string | null;
}

function hasConfirmStepSelectedUser(selectedUser: UserOptional | null): selectedUser is UserOptional {
	return selectedUser !== null;
}

function confirmStepStudents(selectedStudents: User[], selectedUser: User | null): User[] {
	if (selectedStudents.length > 0) return selectedStudents;
	if (!selectedUser) return [];
	return [selectedUser];
}

function confirmStepStudentLabel(count: number): string {
	if (count > 1) return 'Leerlingen';
	return 'Leerling';
}

function ConfirmStepStudentList({ students }: { students: User[] }) {
	if (students.length === 0) return <p className="font-medium">-</p>;
	return (
		<>
			{students.map((student) =>
				hasConfirmStepSelectedUser(student) ? (
					<UserDisplay key={student.user_id} kind="student" profile={student} showEmail />
				) : null,
			)}
		</>
	);
}

export function ConfirmStepPanel({
	selectedUser,
	selectedStudents = [],
	selectedOfferingName,
	selectedLessonType,
	startDate,
	endDate,
	selectedTeacher,
	effectiveSlot,
	roomName,
}: ConfirmStepPanelProps) {
	const { settings } = useAppSettingsContext();
	const students = confirmStepStudents(selectedStudents, selectedUser);

	return (
		<div className="space-y-6">
			<div className="text-center mb-4">
				<h3 className="text-lg font-semibold">Overzicht</h3>
				<p className="text-sm text-muted-foreground">
					Bekijk de samenvatting en bevestig om de overeenkomst aan te maken.
				</p>
			</div>
			<div className="space-y-4 rounded-lg border p-4">
				<ConfirmStepRow label={confirmStepStudentLabel(students.length)}>
					<ConfirmStepStudentList students={students} />
				</ConfirmStepRow>
				<ConfirmSelectedLessonTypeRows
					lessonType={selectedLessonType}
					lessonFormName={selectedOfferingName}
					dateOfBirth={selectedUser?.date_of_birth}
					onDate={startDate}
					ageThresholdYears={settings.vat.age_threshold_years}
				/>
				<ConfirmPeriodDisplayRow startDate={startDate} endDate={endDate} />
				<ConfirmTeacherDisplayRow teacher={selectedTeacher} />
				<ConfirmSlotDisplayRow slot={effectiveSlot} />
				<ConfirmRoomDisplayRow slot={effectiveSlot} roomName={roomName} />
			</div>
		</div>
	);
}
