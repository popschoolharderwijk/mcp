import type { MappedImportRow } from '../shared/converterTypes';
import type {
	EmptyClassPolicy,
	LessonFormEventMode,
	LessonFormPaymentMode,
	LessonFormSignupPolicy,
} from '../shared/courseCatalogHelpers';

export type LessonFrequency = 'weekly' | 'biweekly' | 'monthly';

export type ScheduleFrequencyEntry = {
	durationMinutes: number;
	frequency: LessonFrequency;
};

export type MappedCourseOption = {
	durationMinutes: number;
	frequency: LessonFrequency;
	priceYouthCents: number;
	priceAdultCents: number;
	startDate: string | null;
	skippedUnknownOid: string | null;
};

export type MappedCourseRow = MappedImportRow & {
	name: string;
	costCenter: string | null;
	maxParticipants: number | null;
	options: MappedCourseOption[];
	optionWarnings: string[];
};

export type LessonFormOptionSqlRow = MappedCourseOption & {
	optionId: string;
};

export type LessonTypeFormLink = {
	lessonTypeId: string;
	lessonTypeName: string;
	costCenter: string | null;
};

export type CourseSqlRow = {
	lessonFormId: string;
	lessonFormName: string;
	paymentMode: LessonFormPaymentMode;
	minParticipants: number;
	maxParticipants: number;
	eventMode: LessonFormEventMode;
	seriesLessonCount: number | null;
	emptyClassPolicy: EmptyClassPolicy;
	signupPolicy: LessonFormSignupPolicy;
	minAge: number | null;
	maxAge: number | null;
	options: LessonFormOptionSqlRow[];
	optionWarnings: string[];
	subjectLinks: LessonTypeFormLink[];
};

export type CourseMapResult = { ok: true; row: MappedCourseRow } | { ok: false; oid: string | null; reason: string };
