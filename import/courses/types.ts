import type { MappedImportRow } from '../shared/converterTypes';
import type {
	EmptyClassPolicy,
	OfferingEventMode,
	OfferingPaymentMode,
	OfferingSignupPolicy,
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

export type OfferingOptionSqlRow = MappedCourseOption & {
	optionId: string;
};

export type CourseSqlRow = {
	lessonTypeId: string;
	lessonTypeName: string;
	description: string | null;
	icon: string;
	color: string;
	costCenter: string | null;
	offeringId: string;
	offeringName: string;
	paymentMode: OfferingPaymentMode;
	minParticipants: number;
	maxParticipants: number;
	eventMode: OfferingEventMode;
	seriesLessonCount: number | null;
	emptyClassPolicy: EmptyClassPolicy;
	signupPolicy: OfferingSignupPolicy;
	minAge: number | null;
	maxAge: number | null;
	options: OfferingOptionSqlRow[];
	optionWarnings: string[];
};

export type CourseMapResult = { ok: true; row: MappedCourseRow } | { ok: false; oid: string | null; reason: string };
