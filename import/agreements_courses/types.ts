import type { LessonFrequency } from '../courses/types';
import type { MapDocResult, MappedImportRow } from '../shared/converterTypes';

export type SchedulePhaseShiftDeviationSql = {
	sourceType: 'scheduled_class';
	sourceId: string;
	originalDate: string;
	actualDate: string;
	startTime: string;
};

export type MappedAgreementCourseRow = MappedImportRow & {
	studentUserId: string;
	teacherUserId: string;
	studentMongoOid: string;
	teacherMongoOid: string;
	lessonTypeId: string;
	lessonFormId: string;
	lessonFormOptionId: string | null;
	lessonFormMaxParticipants: number;
	classMinAge: number | null;
	classMaxAge: number | null;
	courseOid: string;
	durationMinutes: number;
	frequency: LessonFrequency;
	priceYouthCents: number;
	priceAdultCents: number;
	dayOfWeek: number;
	startTime: string;
	startDate: string;
	/** Amsterdam YMD of the schedule slot used for day/time; biweekly phase key. */
	scheduleSlotDate: string;
	endDate: string | null;
	isActive: true;
	notes: string | null;
	signupSource: 'staff';
	/** When true, SQL also upserts this duration/frequency onto lesson_form_options. */
	synthesizeLessonFormOption: boolean;
	optionWarning: string | null;
	eventsMismatchWarning: string | null;
};

export type AgreementCourseSqlRow = MappedAgreementCourseRow & {
	agreementId: string;
	scheduledClassId: string | null;
	/** Slot key used to assign scheduledClassId; kept so SQL rebuild stays idempotent. */
	classSlotKey: string | null;
	phaseShiftDeviation: SchedulePhaseShiftDeviationSql | null;
};

export type AgreementCourseMapResult = MapDocResult<MappedAgreementCourseRow>;
