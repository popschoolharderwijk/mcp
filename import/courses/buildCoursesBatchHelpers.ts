import { classifySourceKeys } from '../shared/classifySourceKeysHelpers';
import type { ImportBatch } from '../shared/converterTypes';
import {
	type CourseCatalogEntry,
	getLessonFormKnobs,
	type LessonFormKnobs,
	lessonFormOptionMapKey,
	resolveCourseCatalog,
	resolveLessonFormMaxParticipants,
	TARGET_LESSON_TYPES,
} from '../shared/courseCatalogHelpers';
import { ensureMappedId, type MongoIdMap, setMappedId } from '../shared/idMapHelpers';
import { assignSortedReportKeys, recordKeys } from '../shared/importKeySetHelpers';
import { getImportSettings } from '../shared/importRuntimeSettingsHelpers';
import { invertLessonTypeAliases } from '../shared/lessonTypeAliasHelpers';
import { createEmptyReport, type ImportReport } from '../shared/reportHelpers';
import { courseRowWarningReasons, IGNORED_KEYS, MAPPED_KEYS, mapCourseDoc } from './mapCourseHelpers';
import type {
	CourseSqlRow,
	LessonFormOptionSqlRow,
	LessonTypeFormLink,
	MappedCourseOption,
	MappedCourseRow,
} from './types';

function optionKey(opt: MappedCourseOption): string {
	return `${opt.durationMinutes}\0${opt.frequency}`;
}

type LessonFormAccumulator = {
	row: CourseSqlRow;
	mongoMaxParticipants: number | null;
};

function allocateId(
	idMap: MongoIdMap,
	bucket: string,
	key: string,
	createId: () => string,
): { idMap: MongoIdMap; id: string; created: boolean } {
	const ensured = ensureMappedId(idMap, bucket, key, createId);
	return { idMap: ensured.map, id: ensured.id, created: ensured.created };
}

function allocateLessonFormOptionIds(params: {
	idMap: MongoIdMap;
	lessonFormName: string;
	options: MappedCourseOption[];
	createId: () => string;
}): { idMap: MongoIdMap; options: LessonFormOptionSqlRow[] } {
	let idMap = params.idMap;
	const options: LessonFormOptionSqlRow[] = [];
	for (const opt of params.options) {
		const allocated = allocateId(
			idMap,
			'lesson_form_option_name',
			lessonFormOptionMapKey(params.lessonFormName, opt.durationMinutes, opt.frequency),
			params.createId,
		);
		idMap = allocated.idMap;
		options.push({ ...opt, optionId: allocated.id });
	}
	return { idMap, options };
}

function mergeLessonFormOptions(params: {
	target: CourseSqlRow;
	incoming: MappedCourseRow;
	idMap: MongoIdMap;
	createId: () => string;
}): { idMap: MongoIdMap; newWarnings: string[] } {
	const newWarnings: string[] = [...params.incoming.optionWarnings];
	const byKey = new Map(params.target.options.map((opt) => [optionKey(opt), opt]));
	let idMap = params.idMap;
	for (const opt of params.incoming.options) {
		const key = optionKey(opt);
		const existing = byKey.get(key);
		if (!existing) {
			const allocated = allocateId(
				idMap,
				'lesson_form_option_name',
				lessonFormOptionMapKey(params.target.lessonFormName, opt.durationMinutes, opt.frequency),
				params.createId,
			);
			idMap = allocated.idMap;
			const withId: LessonFormOptionSqlRow = { ...opt, optionId: allocated.id };
			byKey.set(key, withId);
			params.target.options.push(withId);
			continue;
		}
		if (existing.priceYouthCents !== opt.priceYouthCents || existing.priceAdultCents !== opt.priceAdultCents) {
			const warning = `Conflicting price for ${opt.durationMinutes}min/${opt.frequency}: kept ${existing.priceYouthCents}, ignored ${opt.priceYouthCents} from ${params.incoming.mongoOid}`;
			params.target.optionWarnings.push(warning);
			newWarnings.push(warning);
		}
	}
	for (const warning of params.incoming.optionWarnings) {
		params.target.optionWarnings.push(warning);
	}
	return { idMap, newWarnings };
}

function mapLessonFormOptionIds(params: {
	idMap: MongoIdMap;
	courseOid: string;
	lessonFormName: string;
	options: LessonFormOptionSqlRow[];
}): MongoIdMap {
	let idMap = params.idMap;
	const first = params.options[0];
	if (first != null) {
		idMap = setMappedId(idMap, 'lesson_form_option', params.courseOid, first.optionId);
	}
	for (const opt of params.options) {
		idMap = setMappedId(
			idMap,
			'lesson_form_option',
			lessonFormOptionMapKey(params.courseOid, opt.durationMinutes, opt.frequency),
			opt.optionId,
		);
		idMap = setMappedId(
			idMap,
			'lesson_form_option',
			lessonFormOptionMapKey(params.lessonFormName, opt.durationMinutes, opt.frequency),
			opt.optionId,
		);
	}
	return idMap;
}

function buildLessonFormSqlRow(params: {
	entry: CourseCatalogEntry;
	knobs: LessonFormKnobs;
	lessonFormId: string;
	maxParticipants: number;
	options: LessonFormOptionSqlRow[];
	optionWarnings: string[];
	subjectLink: LessonTypeFormLink;
}): CourseSqlRow {
	return {
		lessonFormId: params.lessonFormId,
		lessonFormName: params.entry.lessonForm,
		paymentMode: params.knobs.paymentMode,
		minParticipants: Math.min(params.knobs.minParticipants, params.maxParticipants),
		maxParticipants: params.maxParticipants,
		eventMode: params.knobs.eventMode,
		seriesLessonCount: params.knobs.seriesLessonCount,
		emptyClassPolicy: params.knobs.emptyClassPolicy,
		signupPolicy: params.knobs.signupPolicy,
		minAge: params.knobs.minAge,
		maxAge: params.knobs.maxAge,
		options: params.options,
		optionWarnings: params.optionWarnings,
		subjectLinks: [params.subjectLink],
	};
}

function upsertSubjectLink(row: CourseSqlRow, link: LessonTypeFormLink): void {
	const existing = row.subjectLinks.find((item) => item.lessonTypeName === link.lessonTypeName);
	if (existing == null) {
		row.subjectLinks.push(link);
		return;
	}
	if (existing.costCenter == null && link.costCenter != null) {
		existing.costCenter = link.costCenter;
	}
}

function resolveCourseAliasMap(
	useLessonTypeAliases: boolean,
	lessonTypeAliases: Record<string, string>,
): { ok: true; sourceToCanonical: Map<string, string> } | { ok: false; error: string } {
	if (!useLessonTypeAliases) return { ok: true, sourceToCanonical: new Map() };
	const inverted = invertLessonTypeAliases(lessonTypeAliases);
	if (!inverted.ok) return inverted;
	return { ok: true, sourceToCanonical: inverted.sourceToCanonical };
}

function compareCourseSqlRows(a: CourseSqlRow, b: CourseSqlRow): number {
	return a.lessonFormName.localeCompare(b.lessonFormName);
}

function recordCourseDocFailure(report: ImportReport, oid: string | null, reason: string): void {
	report.failed += 1;
	report.failures.push({ oid, reason });
}

function mergeExistingLessonForm(params: {
	existing: LessonFormAccumulator;
	mapped: MappedCourseRow;
	knobs: LessonFormKnobs;
	subjectLink: LessonTypeFormLink;
	idMap: MongoIdMap;
	createId: () => string;
	report: ImportReport;
}): MongoIdMap {
	params.report.updated += 1;
	upsertSubjectLink(params.existing.row, params.subjectLink);
	const merged = mergeLessonFormOptions({
		target: params.existing.row,
		incoming: params.mapped,
		idMap: params.idMap,
		createId: params.createId,
	});
	if (params.mapped.maxParticipants != null) {
		const nextMax = resolveLessonFormMaxParticipants(params.mapped.maxParticipants, params.knobs);
		if (params.existing.mongoMaxParticipants == null || nextMax > params.existing.row.maxParticipants) {
			params.existing.row.maxParticipants = nextMax;
			params.existing.row.minParticipants = Math.min(params.knobs.minParticipants, nextMax);
			params.existing.mongoMaxParticipants = params.mapped.maxParticipants;
		}
	}
	const idMap = mapLessonFormOptionIds({
		idMap: merged.idMap,
		courseOid: params.mapped.mongoOid,
		lessonFormName: params.existing.row.lessonFormName,
		options: params.existing.row.options,
	});
	for (const reason of merged.newWarnings) {
		params.report.warnings.push({ oid: params.mapped.mongoOid, reason });
	}
	return idMap;
}

type CourseDocApplyState = {
	idMap: MongoIdMap;
	report: ImportReport;
	skippedKeySet: Set<string>;
	ignoredKeySet: Set<string>;
	lessonTypeIds: Map<string, string>;
	lessonForms: Map<string, LessonFormAccumulator>;
	createId: () => string;
	settings: ReturnType<typeof getImportSettings>;
	sourceToCanonical: Map<string, string>;
};

function recordCourseDocKeys(params: CourseDocApplyState & { doc: unknown }): void {
	if (!isCourseDocObject(params.doc)) return;
	const classified = classifySourceKeys(params.doc, MAPPED_KEYS, IGNORED_KEYS);
	recordKeys(params.skippedKeySet, classified.skippedKeys);
	recordKeys(params.ignoredKeySet, classified.ignoredKeys);
}

function isCourseDocObject(doc: unknown): doc is Record<string, unknown> {
	if (doc === null) return false;
	if (typeof doc !== 'object') return false;
	return !Array.isArray(doc);
}

function resolveMappedCourseCatalog(params: CourseDocApplyState, courseName: string) {
	return resolveCourseCatalog({
		courseName,
		useLessonTypeAliases: params.settings.useLessonTypeAliases,
		sourceToCanonical: params.sourceToCanonical,
		courseCatalog: params.settings.courseCatalog,
	});
}

function applyCourseDoc(params: CourseDocApplyState & { doc: unknown }): MongoIdMap {
	recordCourseDocKeys(params);

	const mapped = mapCourseDoc(params.doc);
	if (!mapped.ok) {
		recordCourseDocFailure(params.report, mapped.oid, mapped.reason);
		return params.idMap;
	}

	const resolved = resolveMappedCourseCatalog(params, mapped.row.name);
	if (!resolved.ok) {
		recordCourseDocFailure(params.report, mapped.row.mongoOid, resolved.error);
		return params.idMap;
	}

	const knobs = getLessonFormKnobs(resolved.entry.lessonForm);
	if (knobs == null) {
		recordCourseDocFailure(params.report, mapped.row.mongoOid, `Unknown lesson form ${resolved.entry.lessonForm}`);
		return params.idMap;
	}

	const lessonTypeId = params.lessonTypeIds.get(resolved.entry.lessonType);
	if (lessonTypeId == null) {
		recordCourseDocFailure(params.report, mapped.row.mongoOid, `Unknown lesson type ${resolved.entry.lessonType}`);
		return params.idMap;
	}

	let idMap = setMappedId(params.idMap, 'lesson_type', mapped.row.mongoOid, lessonTypeId);
	const lessonFormAllocated = allocateId(idMap, 'lesson_form_name', resolved.entry.lessonForm, params.createId);
	idMap = lessonFormAllocated.idMap;
	idMap = setMappedId(idMap, 'lesson_form', mapped.row.mongoOid, lessonFormAllocated.id);

	const subjectLink: LessonTypeFormLink = {
		lessonTypeId,
		lessonTypeName: resolved.entry.lessonType,
		costCenter: mapped.row.costCenter,
	};

	const existing = params.lessonForms.get(resolved.entry.lessonForm);
	if (existing) {
		return mergeExistingLessonForm({
			existing,
			mapped: mapped.row,
			knobs,
			subjectLink,
			idMap,
			createId: params.createId,
			report: params.report,
		});
	}

	return createLessonFormFromCourseDoc({
		params,
		mapped: mapped.row,
		resolvedEntry: resolved.entry,
		knobs,
		subjectLink,
		lessonFormAllocated,
		idMap,
	});
}

function createLessonFormFromCourseDoc(args: {
	params: CourseDocApplyState;
	mapped: MappedCourseRow;
	resolvedEntry: CourseCatalogEntry;
	knobs: NonNullable<ReturnType<typeof getLessonFormKnobs>>;
	subjectLink: LessonTypeFormLink;
	lessonFormAllocated: { id: string; created: boolean; idMap: MongoIdMap };
	idMap: MongoIdMap;
}): MongoIdMap {
	const maxParticipants = resolveLessonFormMaxParticipants(args.mapped.maxParticipants, args.knobs);
	const allocatedOptions = allocateLessonFormOptionIds({
		idMap: args.idMap,
		lessonFormName: args.resolvedEntry.lessonForm,
		options: args.mapped.options,
		createId: args.params.createId,
	});
	const sqlRow = buildLessonFormSqlRow({
		entry: args.resolvedEntry,
		knobs: args.knobs,
		lessonFormId: args.lessonFormAllocated.id,
		maxParticipants,
		options: allocatedOptions.options,
		optionWarnings: [...args.mapped.optionWarnings],
		subjectLink: args.subjectLink,
	});
	args.params.lessonForms.set(args.resolvedEntry.lessonForm, {
		row: sqlRow,
		mongoMaxParticipants: args.mapped.maxParticipants,
	});
	const idMap = mapLessonFormOptionIds({
		idMap: allocatedOptions.idMap,
		courseOid: args.mapped.mongoOid,
		lessonFormName: args.resolvedEntry.lessonForm,
		options: allocatedOptions.options,
	});
	recordLessonFormCreateOrUpdate(args.params.report, args.lessonFormAllocated.created);
	for (const reason of courseRowWarningReasons(sqlRow)) {
		args.params.report.warnings.push({ oid: args.mapped.mongoOid, reason });
	}
	return idMap;
}

function recordLessonFormCreateOrUpdate(report: CourseDocApplyState['report'], created: boolean): void {
	if (created) {
		report.created += 1;
		return;
	}
	report.updated += 1;
}

function applyCourseDocs(params: CourseDocApplyState & { docs: unknown[] }): MongoIdMap {
	let idMap = params.idMap;
	for (const doc of params.docs) {
		idMap = applyCourseDoc({ ...params, doc, idMap });
	}
	return idMap;
}

/**
 * Map courses through season aliases and the catalog map.
 * Shared lesson_type uuid per subject, shared lesson_form uuid per school-wide form name.
 */
export function buildCoursesBatch(
	docs: unknown[],
	initialIdMap: MongoIdMap,
	createId: () => string = () => crypto.randomUUID(),
): ImportBatch<CourseSqlRow> {
	const settings = getImportSettings();
	const aliases = resolveCourseAliasMap(settings.useLessonTypeAliases, settings.lessonTypeAliases);
	if (!aliases.ok) {
		const report = createEmptyReport();
		report.failed = 1;
		report.failures.push({ oid: null, reason: aliases.error });
		return { idMap: initialIdMap, sqlRows: [], report };
	}
	const sourceToCanonical = aliases.sourceToCanonical;

	let idMap = initialIdMap;
	const report = createEmptyReport();
	const skippedKeySet = new Set<string>();
	const ignoredKeySet = new Set<string>();
	const lessonTypeIds = new Map<string, string>();
	const lessonForms = new Map<string, LessonFormAccumulator>();

	for (const lessonType of TARGET_LESSON_TYPES) {
		const allocated = allocateId(idMap, 'lesson_type_name', lessonType.name, createId);
		idMap = allocated.idMap;
		lessonTypeIds.set(lessonType.name, allocated.id);
	}

	idMap = applyCourseDocs({
		docs,
		idMap,
		report,
		skippedKeySet,
		ignoredKeySet,
		lessonTypeIds,
		lessonForms,
		createId,
		settings,
		sourceToCanonical,
	});

	assignSortedReportKeys(report, skippedKeySet, ignoredKeySet);
	const sqlRows = [...lessonForms.values()].map((item) => item.row).sort(compareCourseSqlRows);
	return { idMap, sqlRows, report };
}
