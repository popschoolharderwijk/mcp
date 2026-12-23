import type { ScheduleFrequencyEntry } from '../courses/types';
import { readPositiveLessonCount, resolveAgreementEndDate } from '../shared/agreementEndDateHelpers';
import {
	type CourseCatalogEntry,
	getLessonFormKnobs,
	lessonFormOptionMapKey,
	resolveCourseCatalog,
	resolveLessonFormMaxParticipants,
} from '../shared/courseCatalogHelpers';
import { normalizeIsoDate } from '../shared/dateHelpers';
import { getMappedId, type MongoIdMap } from '../shared/idMapHelpers';
import { getImportSettings } from '../shared/importRuntimeSettingsHelpers';
import { invertLessonTypeAliases } from '../shared/lessonTypeAliasHelpers';
import { asFiniteNumber } from '../shared/numberHelpers';
import { extractMongoOid } from '../shared/parseMongoExportHelpers';
import { pickLatestScheduleSlot } from '../shared/scheduleSlotHelpers';
import { type CoursePriceIndex, resolveAgreementCoursePrice } from './coursePriceIndexHelpers';
import { eventsLessonCountMismatchWarning } from './deriveAgreementEndDateHelpers';
import type { AgreementCourseMapResult, MappedAgreementCourseRow } from './types';

export { pickLatestScheduleSlot } from '../shared/scheduleSlotHelpers';

/** Mongo keys that `mapAgreementCourseDoc` reads into the import. */
export const MAPPED_KEYS = new Set([
	'_id',
	'course',
	'student',
	'teacher',
	'agreementnumber',
	'description',
	'durationfreq',
	'startdate',
	'enddate',
	'comments',
	'schedule',
	'numberoflessons',
	'autorenewal',
	'events',
]);

/** Known Mongo keys that we intentionally do not import. */
export const IGNORED_KEYS = new Set([
	'processed',
	'extra_costs',
	'debtor',
	'custom_monthly_price',
	'funding',
	'haltbilling',
	'monthlyprice',
	'noscheduling',
	'paymenttype',
	'teacher_notes',
]);

type CourseCatalogContext = {
	entry: CourseCatalogEntry;
	maxParticipants: number;
};

let scheduleFrequencyMap: Map<string, ScheduleFrequencyEntry> = new Map();
let coursePriceIndex: CoursePriceIndex = new Map();
let courseCatalogByOid: Map<string, CourseCatalogContext> = new Map();

export function setAgreementScheduleFrequencyMap(map: Map<string, ScheduleFrequencyEntry>): void {
	scheduleFrequencyMap = map;
}

export function setAgreementCoursePriceIndex(index: CoursePriceIndex): void {
	coursePriceIndex = index;
}

export function setAgreementCourseCatalogByOid(index: Map<string, CourseCatalogContext>): void {
	courseCatalogByOid = index;
}

function readCourseName(record: Record<string, unknown>): string {
	return typeof record.name === 'string' ? record.name.trim() : '';
}

/** Build courseOid → catalog entry and lesson form max_participants from Mongo course docs. */
export function buildCourseCatalogByOid(courseDocs: unknown[]): Map<string, CourseCatalogContext> {
	const settings = getImportSettings();
	let sourceToCanonical = new Map<string, string>();
	if (settings.useLessonTypeAliases) {
		const inverted = invertLessonTypeAliases(settings.lessonTypeAliases);
		if (inverted.ok) sourceToCanonical = inverted.sourceToCanonical;
	}

	const index = new Map<string, CourseCatalogContext>();
	for (const doc of courseDocs) {
		if (doc === null || typeof doc !== 'object' || Array.isArray(doc)) continue;
		const record = doc as Record<string, unknown>;
		const oid = extractMongoOid(record._id);
		if (!oid) continue;
		const name = readCourseName(record);
		if (!name) continue;
		const resolved = resolveCourseCatalog({
			courseName: name,
			useLessonTypeAliases: settings.useLessonTypeAliases,
			sourceToCanonical,
			courseCatalog: settings.courseCatalog,
		});
		if (!resolved.ok) continue;
		const knobs = getLessonFormKnobs(resolved.entry.lessonForm);
		if (knobs == null) continue;
		index.set(oid, {
			entry: resolved.entry,
			maxParticipants: resolveLessonFormMaxParticipants(asFiniteNumber(record.maxparticipants), knobs),
		});
	}
	return index;
}

function asOptionalString(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const trimmed = value.trim();
	return trimmed.length > 0 ? trimmed : null;
}

function buildNotes(
	agreementNumber: string | null,
	description: string | null,
	comments: string | null,
): string | null {
	const parts = [agreementNumber, description, comments].filter((part): part is string => part != null);
	return parts.length > 0 ? parts.join('\n') : null;
}

function mapFail(oid: string | null, reason: string): AgreementCourseMapResult {
	return { ok: false, oid, reason };
}

function requireMappedId(
	idMap: MongoIdMap,
	entityType: string,
	mongoOid: string | null,
	agreementOid: string,
): { ok: true; id: string; mongoOid: string } | { ok: false; result: AgreementCourseMapResult } {
	if (!mongoOid) {
		return { ok: false, result: mapFail(agreementOid, `Missing ${entityType} oid`) };
	}
	const id = getMappedId(idMap, entityType, mongoOid);
	if (!id) {
		return { ok: false, result: mapFail(agreementOid, `Missing id-map ${entityType} ${mongoOid}`) };
	}
	return { ok: true, id, mongoOid };
}

type MappedParties = {
	studentUserId: string;
	teacherUserId: string;
	studentMongoOid: string;
	teacherMongoOid: string;
	lessonTypeId: string;
	lessonFormId: string;
	courseOid: string;
};

function resolveMappedParties(
	idMap: MongoIdMap,
	record: Record<string, unknown>,
	agreementOid: string,
): { ok: true; parties: MappedParties } | { ok: false; result: AgreementCourseMapResult } {
	const student = requireMappedId(idMap, 'student', extractMongoOid(record.student), agreementOid);
	if (!student.ok) return student;
	const teacher = requireMappedId(idMap, 'teacher', extractMongoOid(record.teacher), agreementOid);
	if (!teacher.ok) return teacher;
	const courseOid = extractMongoOid(record.course);
	const lessonType = requireMappedId(idMap, 'lesson_type', courseOid, agreementOid);
	if (!lessonType.ok) return lessonType;
	const lessonForm = requireMappedId(idMap, 'lesson_form', courseOid, agreementOid);
	if (!lessonForm.ok) return lessonForm;

	return {
		ok: true,
		parties: {
			studentUserId: student.id,
			teacherUserId: teacher.id,
			studentMongoOid: student.mongoOid,
			teacherMongoOid: teacher.mongoOid,
			lessonTypeId: lessonType.id,
			lessonFormId: lessonForm.id,
			courseOid: lessonType.mongoOid,
		},
	};
}

type DurationPriceResolved = {
	durationMinutes: number;
	frequency: ScheduleFrequencyEntry['frequency'];
	priceYouthCents: number;
	priceAdultCents: number;
	synthesizeLessonFormOption: boolean;
	optionWarning: string | null;
};

function resolveDurationAndPrice(
	record: Record<string, unknown>,
	courseOid: string,
	agreementOid: string,
): { ok: true; value: DurationPriceResolved } | { ok: false; result: AgreementCourseMapResult } {
	const durationFreqOid = extractMongoOid(record.durationfreq);
	if (!durationFreqOid) {
		return { ok: false, result: mapFail(agreementOid, 'Missing durationfreq oid') };
	}
	const scheduleEntry = scheduleFrequencyMap.get(durationFreqOid);
	if (!scheduleEntry) {
		return { ok: false, result: mapFail(agreementOid, `Unknown durationfreq oid ${durationFreqOid}`) };
	}

	const resolvedPrice = resolveAgreementCoursePrice(coursePriceIndex, courseOid, durationFreqOid);
	if (resolvedPrice == null) {
		return {
			ok: false,
			result: mapFail(
				agreementOid,
				`Missing course price for course ${courseOid} durationfreq ${durationFreqOid}`,
			),
		};
	}

	const priceCents = Math.round(resolvedPrice.price * 100);
	return {
		ok: true,
		value: {
			durationMinutes: scheduleEntry.durationMinutes,
			frequency: scheduleEntry.frequency,
			priceYouthCents: priceCents,
			priceAdultCents: priceCents,
			synthesizeLessonFormOption: resolvedPrice.synthesizeLessonFormOption,
			optionWarning: resolvedPrice.synthesizeLessonFormOption
				? `Missing frequency_mnd_prices for durationfreq ${durationFreqOid}; synthesizing lesson_form_option at ${resolvedPrice.price}`
				: null,
		},
	};
}

function resolveScheduleAndStart(
	record: Record<string, unknown>,
	agreementOid: string,
):
	| {
			ok: true;
			dayOfWeek: number;
			startTime: string;
			startDate: string;
			scheduleSlotDate: string;
			endDate: string | null;
	  }
	| { ok: false; result: AgreementCourseMapResult } {
	const scheduleSlot = pickLatestScheduleSlot(record.schedule);
	if (!scheduleSlot) {
		return { ok: false, result: mapFail(agreementOid, 'Missing usable schedule startdatetime') };
	}

	const startDate = normalizeIsoDate(asOptionalString(record.startdate));
	if (!startDate) {
		return { ok: false, result: mapFail(agreementOid, 'Missing or invalid startdate') };
	}

	const endDateRaw = asOptionalString(record.enddate);
	let endDate: string | null = null;
	if (endDateRaw != null) {
		endDate = normalizeIsoDate(endDateRaw);
		if (!endDate) {
			return { ok: false, result: mapFail(agreementOid, 'Invalid enddate') };
		}
		if (endDate < startDate) {
			return { ok: false, result: mapFail(agreementOid, 'enddate must be >= startdate') };
		}
	}

	return {
		ok: true,
		dayOfWeek: scheduleSlot.dayOfWeek,
		startTime: scheduleSlot.startTime,
		startDate,
		scheduleSlotDate: scheduleSlot.slotDate,
		endDate,
	};
}

function resolveLessonFormOptionId(
	idMap: MongoIdMap,
	courseOid: string,
	durationMinutes: number,
	frequency: string,
	synthesize: boolean,
): string | null {
	const composite = getMappedId(
		idMap,
		'lesson_form_option',
		lessonFormOptionMapKey(courseOid, durationMinutes, frequency),
	);
	if (composite != null) return composite;
	if (!synthesize) {
		return getMappedId(idMap, 'lesson_form_option', courseOid) ?? null;
	}
	return null;
}

/** Convert a Mongo agreements_course document into a mapped lesson_agreements row. */
export function mapAgreementCourseDoc(doc: unknown, idMap: MongoIdMap): AgreementCourseMapResult {
	if (doc === null || typeof doc !== 'object' || Array.isArray(doc)) {
		return mapFail(null, 'Document is not an object');
	}

	const record = doc as Record<string, unknown>;
	const mongoOid = extractMongoOid(record._id);
	if (!mongoOid) {
		return mapFail(null, 'Missing _id.$oid');
	}

	const parties = resolveMappedParties(idMap, record, mongoOid);
	if (!parties.ok) return parties.result;

	const catalog = courseCatalogByOid.get(parties.parties.courseOid);
	if (catalog == null) {
		return mapFail(mongoOid, `Missing catalog mapping for course ${parties.parties.courseOid}`);
	}

	const durationPrice = resolveDurationAndPrice(record, parties.parties.courseOid, mongoOid);
	if (!durationPrice.ok) return durationPrice.result;

	const scheduleStart = resolveScheduleAndStart(record, mongoOid);
	if (!scheduleStart.ok) return scheduleStart.result;

	const courseOid = parties.parties.courseOid;
	const numberOfLessons = readPositiveLessonCount(record.numberoflessons);
	const endDate = resolveAgreementEndDate(
		record,
		scheduleStart.endDate,
		scheduleStart.startDate,
		scheduleStart.dayOfWeek,
		durationPrice.value.frequency,
	);
	const lessonFormOptionId = resolveLessonFormOptionId(
		idMap,
		courseOid,
		durationPrice.value.durationMinutes,
		durationPrice.value.frequency,
		durationPrice.value.synthesizeLessonFormOption,
	);
	const synthesizeLessonFormOption = durationPrice.value.synthesizeLessonFormOption || lessonFormOptionId == null;

	const row: MappedAgreementCourseRow = {
		mongoOid,
		studentUserId: parties.parties.studentUserId,
		teacherUserId: parties.parties.teacherUserId,
		studentMongoOid: parties.parties.studentMongoOid,
		teacherMongoOid: parties.parties.teacherMongoOid,
		lessonTypeId: parties.parties.lessonTypeId,
		lessonFormId: parties.parties.lessonFormId,
		lessonFormOptionId,
		lessonFormMaxParticipants: catalog.maxParticipants,
		classMinAge: catalog.entry.classMinAge,
		classMaxAge: catalog.entry.classMaxAge,
		courseOid,
		durationMinutes: durationPrice.value.durationMinutes,
		frequency: durationPrice.value.frequency,
		priceYouthCents: durationPrice.value.priceYouthCents,
		priceAdultCents: durationPrice.value.priceAdultCents,
		dayOfWeek: scheduleStart.dayOfWeek,
		startTime: scheduleStart.startTime,
		startDate: scheduleStart.startDate,
		scheduleSlotDate: scheduleStart.scheduleSlotDate,
		endDate,
		isActive: true,
		notes: buildNotes(
			asOptionalString(record.agreementnumber),
			asOptionalString(record.description),
			asOptionalString(record.comments),
		),
		signupSource: 'staff',
		synthesizeLessonFormOption,
		optionWarning: synthesizeLessonFormOption
			? (durationPrice.value.optionWarning ??
				`Missing lesson_form_option for course ${courseOid} ${durationPrice.value.durationMinutes}min/${durationPrice.value.frequency}; synthesizing lesson_form_option`)
			: null,
		eventsMismatchWarning: eventsLessonCountMismatchWarning(record.events, numberOfLessons),
	};

	return { ok: true, row };
}

export function agreementCourseRowWarningReasons(row: MappedAgreementCourseRow): string[] {
	const warnings: string[] = [];
	if (row.optionWarning != null) warnings.push(row.optionWarning);
	if (row.eventsMismatchWarning != null) warnings.push(row.eventsMismatchWarning);
	return warnings;
}
