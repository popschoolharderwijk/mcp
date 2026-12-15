import { useEffect, useState } from 'react';
import { useAppSettingsContext } from '@/components/AppSettingsProvider';
import type { FreeSlotForTeacher } from '@/lib/agreementSlots';
import type { TrialLessonsSetting } from '@/lib/settings/appSettingsTypes';
import {
	getScheduleTrialLessonResetValues,
	type ScheduleTrialLessonSignupRequestPrefill,
	scheduleTrialStudentFieldsFromUser,
	todayPlus,
} from '@/lib/trial-lessons/scheduleTrialLessonHelpers';
import type { User } from '@/types/users';

function resetFormFields(
	signupRequest: ScheduleTrialLessonSignupRequestPrefill | null | undefined,
	trial: TrialLessonsSetting,
	setters: {
		setSelectedStudentUserId: (value: string | null) => void;
		setStudentEmail: (value: string) => void;
		setStudentFirstName: (value: string) => void;
		setStudentLastName: (value: string) => void;
		setStudentDateOfBirth: (value: string | null) => void;
		setLessonTypeId: (value: string | null) => void;
		setNotes: (value: string) => void;
		setSelected: (value: FreeSlotForTeacher | null) => void;
		setFromDate: (value: string) => void;
		setToDate: (value: string) => void;
		setDuration: (value: number) => void;
	},
) {
	const values = getScheduleTrialLessonResetValues(signupRequest, trial);
	setters.setSelectedStudentUserId(null);
	setters.setStudentEmail(values.studentEmail);
	setters.setStudentFirstName(values.studentFirstName);
	setters.setStudentLastName(values.studentLastName);
	setters.setStudentDateOfBirth(null);
	setters.setLessonTypeId(values.lessonTypeId);
	setters.setNotes(values.notes);
	setters.setSelected(null);
	setters.setFromDate(values.fromDate);
	setters.setToDate(values.toDate);
	setters.setDuration(values.duration);
}

export function useScheduleTrialLessonFormState(
	open: boolean,
	signupRequest: ScheduleTrialLessonSignupRequestPrefill | null | undefined,
) {
	const { settings } = useAppSettingsContext();
	const trial = settings.trial_lessons;
	const [fromDate, setFromDate] = useState(() => todayPlus(1));
	const [toDate, setToDate] = useState(() => todayPlus(trial.horizon_days));
	const [duration, setDuration] = useState(() => trial.default_duration_minutes);
	const [notes, setNotes] = useState('');
	const [selectedStudentUserId, setSelectedStudentUserId] = useState<string | null>(null);
	const [studentEmail, setStudentEmail] = useState('');
	const [studentFirstName, setStudentFirstName] = useState('');
	const [studentLastName, setStudentLastName] = useState('');
	const [studentDateOfBirth, setStudentDateOfBirth] = useState<string | null>(null);
	const [lessonTypeId, setLessonTypeId] = useState<string | null>(null);
	const [selected, setSelected] = useState<FreeSlotForTeacher | null>(null);
	const [submitting, setSubmitting] = useState(false);

	useEffect(() => {
		if (!open) return;
		resetFormFields(signupRequest, trial, {
			setSelectedStudentUserId,
			setStudentEmail,
			setStudentFirstName,
			setStudentLastName,
			setStudentDateOfBirth,
			setLessonTypeId,
			setNotes,
			setSelected,
			setFromDate,
			setToDate,
			setDuration,
		});
	}, [open, signupRequest, trial]);

	const setSelectedStudent = (user: User | null) => {
		const next = scheduleTrialStudentFieldsFromUser(user);
		setSelectedStudentUserId(next.selectedStudentUserId);
		setStudentEmail(next.studentEmail);
		setStudentFirstName(next.studentFirstName);
		setStudentLastName(next.studentLastName);
		setStudentDateOfBirth(next.studentDateOfBirth);
	};

	return {
		fromDate,
		toDate,
		duration,
		notes,
		selectedStudentUserId,
		studentEmail,
		studentFirstName,
		studentLastName,
		studentDateOfBirth,
		lessonTypeId,
		selected,
		submitting,
		setFromDate,
		setToDate,
		setDuration,
		setNotes,
		setSelectedStudent,
		setStudentDateOfBirth,
		setLessonTypeId,
		setSelected,
		setSubmitting,
	};
}
