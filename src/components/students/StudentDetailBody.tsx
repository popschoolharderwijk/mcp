import { useCallback, useState } from 'react';
import { StudentDeleteDialog } from '@/components/students/StudentDeleteDialog';
import { UserPageHeader } from '@/components/ui/user-page-header';
import type { useStudentDetailPage } from '@/hooks/useStudentDetailPage';
import { resolvePersonDetailPageShellClass } from '@/lib/profile/personDetailTabsHelpers';
import { formatStudentPhoneSubtitle, type StudentProfileData } from '@/lib/students/studentDetailHelpers';
import type { StudentDetailTabId } from '@/lib/students/studentDetailTabsHelpers';
import { runStudentPageAction } from '@/lib/students/studentsPageControllerHelpers';
import { StudentDetailTabs } from '@/pages/student-detail/StudentDetailTabs';
import type { Student, StudentWithAgreements } from '@/types/students';

type StudentDetailPageData = Pick<
	ReturnType<typeof useStudentDetailPage>,
	'userId' | 'agreements' | 'signupRequests' | 'onProfileUpdate'
>;

interface StudentDetailBodyProps extends StudentDetailPageData {
	profile: StudentProfileData;
	student: Student;
	isPrivileged: boolean;
	isSiteAdmin: boolean;
	canViewPersonalData: boolean;
	canManagePersonalData: boolean;
	canEditAgenda: boolean;
	includeAgenda: boolean;
	includeDanger: boolean;
	activeTab: StudentDetailTabId;
	onTabChange: (tab: StudentDetailTabId) => void;
	onDeleted: () => void;
}

function toStudentWithAgreements(
	student: Student,
	agreements: StudentDetailBodyProps['agreements'],
): StudentWithAgreements {
	return {
		...student,
		agreements,
		agreements_count: agreements.length,
		active_agreements_count: agreements.filter((agreement) => agreement.is_active).length,
	};
}

export function StudentDetailBody({
	profile,
	student,
	userId,
	agreements,
	signupRequests,
	isPrivileged,
	isSiteAdmin,
	canViewPersonalData,
	canManagePersonalData,
	canEditAgenda,
	includeAgenda,
	includeDanger,
	activeTab,
	onTabChange,
	onProfileUpdate,
	onDeleted,
}: StudentDetailBodyProps) {
	const [deleteDialog, setDeleteDialog] = useState<{
		open: boolean;
		student: StudentWithAgreements;
	} | null>(null);

	const onDeleteClick = useCallback(() => {
		setDeleteDialog({
			open: true,
			student: toStudentWithAgreements(student, agreements),
		});
	}, [agreements, student]);

	const confirmDelete = useCallback(async () => {
		await runStudentPageAction(
			{ kind: 'confirm-delete' },
			deleteDialog,
			{
				setDeleteDialog,
				loadStudents: onDeleted,
			},
			{ isSiteAdmin },
		);
	}, [deleteDialog, isSiteAdmin, onDeleted]);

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
				includeDanger={includeDanger}
				activeTab={activeTab}
				onTabChange={onTabChange}
				onProfileUpdate={onProfileUpdate}
				onDeleteClick={onDeleteClick}
			/>

			<StudentDeleteDialog
				deleteDialog={deleteDialog}
				onOpenChange={(open) => {
					if (!open) setDeleteDialog(null);
				}}
				onConfirm={confirmDelete}
			/>
		</div>
	);
}
