import { useCallback, useEffect, useRef, useState } from 'react';
import type {
	AvailabilitySlot,
	ExistingAgendaEventForSlot,
	ExistingAgreementForSlot,
	ExistingTrialLessonForSlot,
} from '@/lib/agreementSlots';
import {
	loadTrialLessonSchedulingData,
	type TrialLessonSchedulingTeacher,
} from '@/lib/trial-lessons/loadTrialLessonSchedulingData';

function shouldLoadTrialLessonSlots(open: boolean, fromDate: string, toDate: string): boolean {
	return open && fromDate !== '' && toDate !== '';
}

export function useTrialLessonSlotMaps(
	open: boolean,
	lessonTypeId: string | null | undefined,
	fromDate: string,
	toDate: string,
	clearSelected: () => void,
) {
	const [teachers, setTeachers] = useState<Map<string, TrialLessonSchedulingTeacher>>(new Map());
	const [availabilityByTeacher, setAvailabilityByTeacher] = useState<Map<string, AvailabilitySlot[]>>(new Map());
	const [agreementsByTeacher, setAgreementsByTeacher] = useState<Map<string, ExistingAgreementForSlot[]>>(new Map());
	const [trialsByTeacher, setTrialsByTeacher] = useState<Map<string, ExistingTrialLessonForSlot[]>>(new Map());
	const [agendaEventsByTeacher, setAgendaEventsByTeacher] = useState<Map<string, ExistingAgendaEventForSlot[]>>(
		new Map(),
	);
	const [loading, setLoading] = useState(false);
	const requestIdRef = useRef(0);

	const applySchedulingData = useCallback(
		(data: Awaited<ReturnType<typeof loadTrialLessonSchedulingData>>) => {
			setTeachers(data.teachers);
			setAvailabilityByTeacher(data.availabilityByTeacher);
			setAgreementsByTeacher(data.agreementsByTeacher);
			setTrialsByTeacher(data.trialsByTeacher);
			setAgendaEventsByTeacher(data.agendaEventsByTeacher);
			clearSelected();
		},
		[clearSelected],
	);

	const reloadSlots = useCallback(() => {
		if (!shouldLoadTrialLessonSlots(open, fromDate, toDate)) {
			requestIdRef.current += 1;
			setLoading(false);
			return;
		}
		const requestId = ++requestIdRef.current;
		setLoading(true);
		void loadTrialLessonSchedulingData(lessonTypeId ?? null, fromDate, toDate).then((data) => {
			if (requestId !== requestIdRef.current) return;
			applySchedulingData(data);
			setLoading(false);
		});
	}, [open, lessonTypeId, fromDate, toDate, applySchedulingData]);

	useEffect(() => {
		reloadSlots();
	}, [reloadSlots]);

	return {
		teachers,
		availabilityByTeacher,
		agreementsByTeacher,
		trialsByTeacher,
		agendaEventsByTeacher,
		loading,
		reloadSlots,
	};
}

export function createTrialLessonClearSelectedHandler(setSelected: (value: null) => void): () => void {
	return () => setSelected(null);
}
