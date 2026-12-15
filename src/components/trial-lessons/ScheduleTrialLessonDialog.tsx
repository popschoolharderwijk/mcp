import type { FormEvent } from 'react';
import { ScheduleTrialLessonFormBody } from '@/components/trial-lessons/ScheduleTrialLessonFormSections';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useScheduleTrialLessonDialog } from '@/hooks/useScheduleTrialLessonDialog';

interface Props {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	signupRequest?: Parameters<typeof useScheduleTrialLessonDialog>[0]['signupRequest'];
	onScheduled?: () => void;
}

export function ScheduleTrialLessonDialog({ open, onOpenChange, signupRequest, onScheduled }: Props) {
	const dialog = useScheduleTrialLessonDialog({ open, signupRequest, onOpenChange, onScheduled });

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-w-2xl">
				<DialogHeader>
					<DialogTitle>Proefles inplannen</DialogTitle>
				</DialogHeader>
				<form onSubmit={(e: FormEvent) => void dialog.handleSubmit(e)} className="space-y-3">
					<ScheduleTrialLessonFormBody
						signupRequest={signupRequest}
						selectedStudentUserId={dialog.selectedStudentUserId}
						studentDateOfBirth={dialog.studentDateOfBirth}
						lessonTypeId={dialog.lessonTypeId}
						lessonTypes={dialog.lessonTypes}
						fromDate={dialog.fromDate}
						toDate={dialog.toDate}
						duration={dialog.duration}
						notes={dialog.notes}
						loading={dialog.loading}
						submitting={dialog.submitting}
						selected={dialog.selected}
						slotsGroupedByDate={dialog.slotsGroupedByDate}
						teachers={dialog.teachers}
						onSelectedStudentChange={dialog.setSelectedStudent}
						onStudentDateOfBirthChange={dialog.setStudentDateOfBirth}
						onLessonTypeChange={dialog.setLessonTypeId}
						onFromDateChange={dialog.setFromDate}
						onToDateChange={dialog.setToDate}
						onDurationChange={dialog.setDuration}
						onNotesChange={dialog.setNotes}
						onSelectSlot={dialog.setSelected}
						onCancel={() => onOpenChange(false)}
					/>
				</form>
			</DialogContent>
		</Dialog>
	);
}
