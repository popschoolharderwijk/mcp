import { UserDisplay } from '@/components/ui/user-display';
import type { UserOptional } from '@/types/users';
import { ConfirmStepRow } from './ConfirmStepRow';

export {
	formatLessonPrice,
	formatWizardPeriodRange,
	isWizardPeriodChanged,
	isWizardSlotChanged,
	isWizardTeacherChanged,
} from './confirmStepHelpers';

export function ConfirmStudentRow({ selectedUser }: { selectedUser: UserOptional | null }) {
	return (
		<ConfirmStepRow label="Leerling" alwaysSame>
			{selectedUser ? <UserDisplay kind="student" profile={selectedUser} showEmail /> : <span>-</span>}
		</ConfirmStepRow>
	);
}
