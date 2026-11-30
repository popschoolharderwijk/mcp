import { UserPageHeader } from '@/components/ui/user-page-header';
import type { useStudentDetailPage } from '@/hooks/useStudentDetailPage';
import { resolvePersonDetailPageShellClass } from '@/lib/profile/personDetailTabsHelpers';
import { formatStudentPhoneSubtitle, type StudentProfileData } from '@/lib/students/studentDetailHelpers';
import type { StudentDetailTabId } from '@/lib/students/studentDetailTabsHelpers';
import { StudentDetailTabs } from '@/pages/student-detail/StudentDetailTabs';
import type { Student } from '@/types/students';

type StudentDetailPageData = Pick<
	ReturnType<typeof useStudentDetailPage>,
	'userId' | 'agreements' | 'signupRequests' | 'onProfileUpdate'
>;

interface StudentDetailBodyProps extends StudentDetailPageData {
	profile: StudentProfileData;
	student: Student;
	isPrivileged: boolean;
	canViewPersonalData: boolean;
	canManagePersonalData: boolean;
	canEditAgenda: boolean;
	includeAgenda: boolean;
	activeTab: StudentDetailTabId;
	onTabChange: (tab: StudentDetailTabId) => void;
}

export function StudentDetailBody({
	profile,
	student,
	userId,
	agreements,
	signupRequests,
	isPrivileged,
	canViewPersonalData,
	canManagePersonalData,
	canEditAgenda,
	includeAgenda,
	activeTab,
	onTabChange,
	onProfileUpdate,
}: StudentDetailBodyProps) {
	return (
		<div className={resolvePersonDetailPageShellClass(activeTab)}>
			<UserPageHeader
				profile={profile}
				subtitle={formatStudentPhoneSubtitle(profile.email, profile.phone_number)}
			/>

			<StudentDetailTabs
				userId={userId}
				student={student}
				agreements={agreements}
				signupRequests={signupRequests}
				isPrivileged={isPrivileged}
				canViewPersonalData={canViewPersonalData}
				canManagePersonalData={canManagePersonalData}
				canEditAgenda={canEditAgenda}
				includeAgenda={includeAgenda}
				activeTab={activeTab}
				onTabChange={onTabChange}
				onProfileUpdate={onProfileUpdate}
			/>
		</div>
	);
}
