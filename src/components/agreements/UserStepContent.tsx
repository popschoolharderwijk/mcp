import { UserStepCreateContent, type UserStepCreateContentProps } from '@/components/agreements/UserStepSections';

type UserStepContentProps = Omit<UserStepCreateContentProps, 'isDuoLesson' | 'partnerStudentUserId' | 'partnerUser'> & {
	isDuoLesson?: UserStepCreateContentProps['isDuoLesson'];
	partnerStudentUserId?: UserStepCreateContentProps['partnerStudentUserId'];
	partnerUser?: UserStepCreateContentProps['partnerUser'];
};

export function UserStepContent({
	selectedStudentUserId,
	selectedLessonTypeId,
	lessonTypes,
	lessonTypeOptions,
	selectedOptionSnapshot,
	dateOfBirth,
	startDate,
	onStudentUserIdChange,
	onUserChange,
	onLessonTypeChange,
	onOptionSnapshotChange,
	isDuoLesson = false,
	partnerStudentUserId = null,
	partnerUser = null,
	onPartnerStudentUserIdChange,
	onPartnerUserChange,
}: UserStepContentProps) {
	return (
		<UserStepCreateContent
			selectedStudentUserId={selectedStudentUserId}
			selectedLessonTypeId={selectedLessonTypeId}
			lessonTypes={lessonTypes}
			lessonTypeOptions={lessonTypeOptions}
			selectedOptionSnapshot={selectedOptionSnapshot}
			dateOfBirth={dateOfBirth}
			startDate={startDate}
			onStudentUserIdChange={onStudentUserIdChange}
			onUserChange={onUserChange}
			onLessonTypeChange={onLessonTypeChange}
			onOptionSnapshotChange={onOptionSnapshotChange}
			isDuoLesson={isDuoLesson}
			partnerStudentUserId={partnerStudentUserId}
			partnerUser={partnerUser}
			onPartnerStudentUserIdChange={onPartnerStudentUserIdChange}
			onPartnerUserChange={onPartnerUserChange}
		/>
	);
}
