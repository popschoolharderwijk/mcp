import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { WizardStep } from '@/components/agreements/WizardStepIndicator';
import { supabase } from '@/integrations/supabase/client';
import type { SlotWithStatus } from '@/lib/agreementSlots';
import type { ClassRoomOption } from '@/lib/classes/classRoomHelpers';
import { loadClassRooms } from '@/lib/classes/classRoomLoad';
import { classHasFreeSeat, peakOverlappingClassSeats } from '@/lib/classes/classSeatHelpers';
import { runWizardLoad, shouldLoadTeacherSlots, shouldLoadTeachers } from '@/pages/agreementWizardLoaders';
import type {
	AgreementTableRow,
	LessonFrequency,
	LessonTypeDisplayFields,
	OfferingOptionSnapshot,
	OfferingRow,
	ScheduledClassRow,
	WizardTeacherInfo,
} from '@/types/lesson-agreements';

type ReloadTeacherSlotsOptions = { feedback?: boolean };

type TeacherSlotsLoadResult = {
	loadFailed: boolean;
	statuses: SlotWithStatus[] | null;
};

export type WizardOffering = Pick<
	OfferingRow,
	| 'id'
	| 'lesson_type_id'
	| 'name'
	| 'payment_mode'
	| 'min_participants'
	| 'max_participants'
	| 'event_mode'
	| 'signup_policy'
	| 'min_age'
	| 'max_age'
	| 'empty_class_policy'
	| 'series_lesson_count'
>;

export type WizardJoinableClass = Pick<
	ScheduledClassRow,
	| 'id'
	| 'teacher_user_id'
	| 'day_of_week'
	| 'start_time'
	| 'duration_minutes'
	| 'frequency'
	| 'offering_option_id'
	| 'price_youth_cents'
	| 'price_adult_cents'
	| 'max_participants'
	| 'min_participants'
	| 'class_status'
	| 'start_date'
	| 'end_date'
	| 'min_age'
	| 'max_age'
> & {
	seatsTaken: number;
	teacherName: string;
};

const JOINABLE_CLASS_STATUSES = ['forming', 'active', 'underfilled'] as const;

function teacherSlotsReloadReady(params: {
	scheduledClassId: string | null;
	teacherUserId: string | null;
	step: WizardStep;
	lessonTypeId: string | null;
	startDate: string;
	endDate: string;
	durationMinutes: number | undefined;
	frequency: LessonFrequency | undefined;
}): { teacherUserId: string; lessonTypeSnapshot: { duration_minutes: number; frequency: LessonFrequency } } | null {
	const lessonTypeSnapshot = buildTeacherSlotLessonTypeSnapshot(params.durationMinutes, params.frequency);
	if (!teacherSlotsReloadFieldsReady(params, lessonTypeSnapshot)) return null;
	if (!params.teacherUserId) return null;
	if (!lessonTypeSnapshot) return null;
	return { teacherUserId: params.teacherUserId, lessonTypeSnapshot };
}

function teacherSlotsReloadFieldsReady(
	params: {
		scheduledClassId: string | null;
		teacherUserId: string | null;
		step: WizardStep;
		lessonTypeId: string | null;
		startDate: string;
		endDate: string;
	},
	lessonTypeSnapshot: { duration_minutes: number; frequency: LessonFrequency } | undefined,
): boolean {
	if (params.scheduledClassId) return false;
	return canReloadTeacherSlots(
		params.teacherUserId,
		params.step,
		params.lessonTypeId,
		params.startDate,
		params.endDate,
		lessonTypeSnapshot,
	);
}

function canReloadTeacherSlots(
	teacherUserId: string | null,
	step: WizardStep,
	lessonTypeId: string | null,
	startDate: string,
	endDate: string,
	lessonTypeSnapshot: { duration_minutes: number; frequency: LessonFrequency } | undefined,
): boolean {
	if (!teacherUserId) return false;
	return shouldLoadTeacherSlots(step, teacherUserId, lessonTypeId, startDate, endDate, lessonTypeSnapshot);
}

function shouldFetchWizardTeachers(
	step: WizardStep,
	lessonTypeId: string | null,
	scheduledClassId: string | null,
): boolean {
	if (!lessonTypeId) return false;
	if (shouldLoadTeachers(step, lessonTypeId)) return true;
	if (!scheduledClassId) return false;
	return step !== WizardStep.User;
}

function slotsOrEmpty(statuses: SlotWithStatus[] | null): SlotWithStatus[] {
	if (!statuses) return [];
	return statuses;
}

function buildTeacherSlotLessonTypeSnapshot(
	durationMinutes: number | undefined,
	frequency: LessonFrequency | undefined,
): { duration_minutes: number; frequency: LessonFrequency } | undefined {
	if (durationMinutes === undefined || frequency === undefined) return undefined;
	return { duration_minutes: durationMinutes, frequency };
}

function wantsTeacherSlotsReloadFeedback(options: ReloadTeacherSlotsOptions | undefined): boolean {
	if (!options) return false;
	return options.feedback === true;
}

function notifyTeacherSlotsReloadResult(
	options: ReloadTeacherSlotsOptions | undefined,
	result: TeacherSlotsLoadResult,
): void {
	if (!wantsTeacherSlotsReloadFeedback(options)) return;
	if (result.loadFailed) {
		toast.error('Fout bij laden tijdslotten');
		return;
	}
	if (result.statuses === null) return;
	toast.success('Tijdslotten vernieuwd');
}

async function loadTeacherSlotsStatuses(params: {
	teacherUserId: string;
	startDate: string;
	endDate: string;
	initialAgreement: AgreementTableRow | null;
	selectedLessonType: { duration_minutes: number; frequency: LessonFrequency };
}): Promise<TeacherSlotsLoadResult> {
	try {
		const statuses = await runWizardLoad('teacherSlots', params);
		return { loadFailed: false, statuses };
	} catch {
		return { loadFailed: true, statuses: null };
	}
}

export function useWizardLessonTypes() {
	const [types, setTypes] = useState<LessonTypeDisplayFields[]>([]);

	useEffect(() => {
		void supabase
			.from('lesson_types')
			.select('id, name, icon, color')
			.eq('is_active', true)
			.order('name')
			.then(({ data }) => setTypes(data ?? []));
	}, []);

	return types;
}

export function useWizardOfferings(lessonTypeId: string | null) {
	const [offerings, setOfferings] = useState<WizardOffering[]>([]);

	useEffect(() => {
		if (!lessonTypeId) {
			setOfferings([]);
			return;
		}
		void supabase
			.from('offerings')
			.select(
				'id, lesson_type_id, name, payment_mode, min_participants, max_participants, event_mode, signup_policy, min_age, max_age, empty_class_policy, series_lesson_count',
			)
			.eq('lesson_type_id', lessonTypeId)
			.eq('is_active', true)
			.order('name')
			.then(({ data }) => setOfferings(data ?? []));
	}, [lessonTypeId]);

	return offerings;
}

/** Loads offering options for the class that owns this agreement. */
export function useWizardLessonTypeOptions(scheduledClassId: string | null) {
	const [offeringId, setOfferingId] = useState<string | null>(null);

	useEffect(() => {
		if (!scheduledClassId) {
			setOfferingId(null);
			return;
		}
		void supabase
			.from('scheduled_classes')
			.select('offering_id')
			.eq('id', scheduledClassId)
			.maybeSingle()
			.then(({ data }) => setOfferingId(data?.offering_id ?? null));
	}, [scheduledClassId]);

	return useWizardOfferingOptions(offeringId);
}

export function useWizardOfferingOptions(offeringId: string | null) {
	const [options, setOptions] = useState<OfferingOptionSnapshot[]>([]);

	useEffect(() => {
		if (!offeringId) {
			setOptions([]);
			return;
		}
		void supabase
			.from('offering_options')
			.select('id, offering_id, duration_minutes, frequency, price_youth_cents, price_adult_cents')
			.eq('offering_id', offeringId)
			.order('duration_minutes')
			.order('frequency')
			.then(({ data }) => setOptions(data ?? []));
	}, [offeringId]);

	return options;
}

function joinableClassQueryEmpty(error: unknown, classes: unknown[] | null): boolean {
	if (error) return true;
	if (!classes) return true;
	return classes.length === 0;
}

async function loadJoinableClasses(offeringId: string): Promise<WizardJoinableClass[]> {
	const { data: classes, error } = await supabase
		.from('scheduled_classes')
		.select(
			'id, teacher_user_id, day_of_week, start_time, duration_minutes, frequency, offering_option_id, price_youth_cents, price_adult_cents, max_participants, min_participants, class_status, start_date, end_date, min_age, max_age',
		)
		.eq('offering_id', offeringId)
		.in('class_status', [...JOINABLE_CLASS_STATUSES])
		.order('day_of_week')
		.order('start_time');
	if (joinableClassQueryEmpty(error, classes) || !classes) return [];

	const classIds = classes.map((row) => row.id);
	const { data: agreements } = await supabase
		.from('lesson_agreements')
		.select('scheduled_class_id, start_date, end_date')
		.in('scheduled_class_id', classIds);

	const seatsTakenByClass = peakSeatsByClassId(classIds, agreements ?? []);
	const teacherNameById = await loadTeacherNamesById(classes.map((row) => row.teacher_user_id));

	return classes
		.map((row) => joinableClassWithSeats(row, seatsTakenByClass, teacherNameById))
		.filter((row) => classHasFreeSeat(row.seatsTaken, row.max_participants));
}

function peakSeatsByClassId(
	classIds: string[],
	agreements: Array<{ scheduled_class_id: string; start_date: string; end_date: string | null }>,
): Map<string, number> {
	const rangesByClass = new Map<string, Array<{ start_date: string; end_date: string | null }>>();
	for (const row of agreements) {
		pushClassSeatRange(rangesByClass, row);
	}
	const seatsTakenByClass = new Map<string, number>();
	for (const classId of classIds) {
		seatsTakenByClass.set(classId, peakOverlappingClassSeats(classSeatRanges(rangesByClass, classId)));
	}
	return seatsTakenByClass;
}

function pushClassSeatRange(
	rangesByClass: Map<string, Array<{ start_date: string; end_date: string | null }>>,
	row: { scheduled_class_id: string; start_date: string; end_date: string | null },
): void {
	const list = rangesByClass.get(row.scheduled_class_id);
	if (!list) {
		rangesByClass.set(row.scheduled_class_id, [{ start_date: row.start_date, end_date: row.end_date }]);
		return;
	}
	list.push({ start_date: row.start_date, end_date: row.end_date });
}

function classSeatRanges(
	rangesByClass: Map<string, Array<{ start_date: string; end_date: string | null }>>,
	classId: string,
): Array<{ start_date: string; end_date: string | null }> {
	const ranges = rangesByClass.get(classId);
	if (!ranges) return [];
	return ranges;
}

async function loadTeacherNamesById(teacherIds: string[]): Promise<Map<string, string>> {
	const uniqueIds = [...new Set(teacherIds)];
	const { data: profiles } = await supabase
		.from('profiles')
		.select('user_id, first_name, last_name')
		.in('user_id', uniqueIds);
	return new Map((profiles ?? []).map((profile) => [profile.user_id, teacherDisplayName(profile)]));
}

function teacherDisplayName(profile: { user_id: string; first_name: string; last_name: string }): string {
	const name = `${profile.first_name} ${profile.last_name}`.trim();
	if (!name) return profile.user_id;
	return name;
}

function joinableClassWithSeats(
	row: Omit<WizardJoinableClass, 'seatsTaken' | 'teacherName'>,
	seatsTakenByClass: Map<string, number>,
	teacherNameById: Map<string, string>,
): WizardJoinableClass {
	return {
		...row,
		seatsTaken: mapCountOrZero(seatsTakenByClass, row.id),
		teacherName: mapNameOrEmpty(teacherNameById, row.teacher_user_id),
	};
}

function mapCountOrZero(counts: Map<string, number>, id: string): number {
	const count = counts.get(id);
	if (count == null) return 0;
	return count;
}

function mapNameOrEmpty(names: Map<string, string>, id: string): string {
	const name = names.get(id);
	if (!name) return '';
	return name;
}

export function useWizardClassRooms() {
	const [rooms, setRooms] = useState<ClassRoomOption[]>([]);

	useEffect(() => {
		void loadClassRooms().then(setRooms);
	}, []);

	return rooms;
}

export function useWizardJoinableClasses(offeringId: string | null, signupPolicy: OfferingRow['signup_policy'] | null) {
	const [classes, setClasses] = useState<WizardJoinableClass[]>([]);

	useEffect(() => {
		if (!offeringId || signupPolicy !== 'join_class') {
			setClasses([]);
			return;
		}
		void loadJoinableClasses(offeringId).then(setClasses);
	}, [offeringId, signupPolicy]);

	return classes;
}

export function useWizardTeacherSlots(
	step: WizardStep,
	teacherUserId: string | null,
	lessonTypeId: string | null,
	startDate: string,
	endDate: string,
	initialAgreement: AgreementTableRow | null,
	selectedLessonType: { duration_minutes: number; frequency: LessonFrequency } | undefined,
	scheduledClassId: string | null = null,
) {
	const [slots, setSlots] = useState<SlotWithStatus[]>([]);
	const [loading, setLoading] = useState(false);
	const requestIdRef = useRef(0);
	const agreementRef = useRef(initialAgreement);
	agreementRef.current = initialAgreement;

	const durationMinutes = selectedLessonType?.duration_minutes;
	const frequency = selectedLessonType?.frequency;

	const clearSlots = useCallback(() => {
		requestIdRef.current += 1;
		setSlots((prev) => (prev.length === 0 ? prev : []));
		setLoading(false);
	}, []);

	const reloadSlots = useCallback(
		async (options?: ReloadTeacherSlotsOptions) => {
			const ready = teacherSlotsReloadReady({
				scheduledClassId,
				teacherUserId,
				step,
				lessonTypeId,
				startDate,
				endDate,
				durationMinutes,
				frequency,
			});
			if (!ready) {
				clearSlots();
				return;
			}

			const requestId = ++requestIdRef.current;
			setLoading(true);
			const result = await loadTeacherSlotsStatuses({
				teacherUserId: ready.teacherUserId,
				startDate,
				endDate,
				initialAgreement: agreementRef.current,
				selectedLessonType: ready.lessonTypeSnapshot,
			});
			if (requestId === requestIdRef.current) {
				setSlots(slotsOrEmpty(result.statuses));
				setLoading(false);
				notifyTeacherSlotsReloadResult(options, result);
			}
		},
		[
			step,
			teacherUserId,
			lessonTypeId,
			startDate,
			endDate,
			durationMinutes,
			frequency,
			scheduledClassId,
			clearSlots,
		],
	);

	useEffect(() => {
		void reloadSlots();
	}, [reloadSlots]);

	return { slots, loading, reloadSlots };
}

export function useWizardTeachers(
	step: WizardStep,
	lessonTypeId: string | null,
	scheduledClassId: string | null = null,
) {
	const [teachers, setTeachers] = useState<WizardTeacherInfo[]>([]);

	useEffect(() => {
		if (!shouldFetchWizardTeachers(step, lessonTypeId, scheduledClassId) || lessonTypeId == null) {
			setTeachers([]);
			return;
		}
		void runWizardLoad('teachers', { lessonTypeId }).then(setTeachers);
	}, [step, lessonTypeId, scheduledClassId]);

	return teachers;
}
