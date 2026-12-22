import { classifySourceKeys } from '../shared/classifySourceKeysHelpers';
import type { ImportBatch } from '../shared/converterTypes';
import {
	type CourseCatalogEntry,
	getOfferingKnobs,
	type OfferingKnobs,
	offeringKnobsKey,
	offeringOptionMapKey,
	resolveCourseCatalog,
	resolveOfferingMaxParticipants,
	TARGET_LESSON_TYPES,
} from '../shared/courseCatalogHelpers';
import { ensureMappedId, type MongoIdMap, setMappedId } from '../shared/idMapHelpers';
import { assignSortedReportKeys, recordKeys } from '../shared/importKeySetHelpers';
import { getImportSettings } from '../shared/importRuntimeSettingsHelpers';
import { invertLessonTypeAliases } from '../shared/lessonTypeAliasHelpers';
import { createEmptyReport, type ImportReport } from '../shared/reportHelpers';
import { courseRowWarningReasons, IGNORED_KEYS, MAPPED_KEYS, mapCourseDoc } from './mapCourseHelpers';
import type { CourseSqlRow, MappedCourseOption, MappedCourseRow, OfferingOptionSqlRow } from './types';

function optionKey(opt: MappedCourseOption): string {
	return `${opt.durationMinutes}\0${opt.frequency}`;
}

type OfferingAccumulator = {
	row: CourseSqlRow;
	mongoMaxParticipants: number | null;
};

function mergeOfferingOptions(target: CourseSqlRow, incoming: MappedCourseRow, createId: () => string): string[] {
	const newWarnings: string[] = [...incoming.optionWarnings];
	const byKey = new Map(target.options.map((opt) => [optionKey(opt), opt]));
	for (const opt of incoming.options) {
		const key = optionKey(opt);
		const existing = byKey.get(key);
		if (!existing) {
			const withId: OfferingOptionSqlRow = { ...opt, optionId: createId() };
			byKey.set(key, withId);
			target.options.push(withId);
			continue;
		}
		if (existing.priceYouthCents !== opt.priceYouthCents || existing.priceAdultCents !== opt.priceAdultCents) {
			const warning = `Conflicting price for ${opt.durationMinutes}min/${opt.frequency}: kept ${existing.priceYouthCents}, ignored ${opt.priceYouthCents} from ${incoming.mongoOid}`;
			target.optionWarnings.push(warning);
			newWarnings.push(warning);
		}
	}
	for (const warning of incoming.optionWarnings) {
		target.optionWarnings.push(warning);
	}
	return newWarnings;
}

function allocateId(
	idMap: MongoIdMap,
	bucket: string,
	key: string,
	createId: () => string,
): { idMap: MongoIdMap; id: string; created: boolean } {
	const ensured = ensureMappedId(idMap, bucket, key, createId);
	return { idMap: ensured.map, id: ensured.id, created: ensured.created };
}

function mapOfferingOptionIds(params: {
	idMap: MongoIdMap;
	courseOid: string;
	options: OfferingOptionSqlRow[];
}): MongoIdMap {
	let idMap = params.idMap;
	const first = params.options[0];
	if (first != null) {
		idMap = setMappedId(idMap, 'offering_option', params.courseOid, first.optionId);
	}
	for (const opt of params.options) {
		idMap = setMappedId(
			idMap,
			'offering_option',
			offeringOptionMapKey(params.courseOid, opt.durationMinutes, opt.frequency),
			opt.optionId,
		);
	}
	return idMap;
}

function buildOfferingSqlRow(params: {
	entry: CourseCatalogEntry;
	knobs: OfferingKnobs;
	lessonTypeId: string;
	offeringId: string;
	costCenter: string | null;
	maxParticipants: number;
	options: OfferingOptionSqlRow[];
	optionWarnings: string[];
}): CourseSqlRow {
	const lessonType = TARGET_LESSON_TYPES.find((row) => row.name === params.entry.lessonType);
	return {
		lessonTypeId: params.lessonTypeId,
		lessonTypeName: params.entry.lessonType,
		description: lessonType?.description ?? null,
		icon: lessonType?.icon ?? 'LuMusic',
		color: lessonType?.color ?? '#0EA5E9',
		costCenter: params.costCenter,
		offeringId: params.offeringId,
		offeringName: params.entry.offering,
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
	};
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
	const byType = a.lessonTypeName.localeCompare(b.lessonTypeName);
	if (byType !== 0) return byType;
	return a.offeringName.localeCompare(b.offeringName);
}

function recordCourseDocFailure(report: ImportReport, oid: string | null, reason: string): void {
	report.failed += 1;
	report.failures.push({ oid, reason });
}

function mergeExistingOffering(params: {
	existing: OfferingAccumulator;
	mapped: MappedCourseRow;
	knobs: OfferingKnobs;
	idMap: MongoIdMap;
	createId: () => string;
	report: ImportReport;
}): MongoIdMap {
	params.report.updated += 1;
	const warningReasons = mergeOfferingOptions(params.existing.row, params.mapped, params.createId);
	if (params.mapped.maxParticipants != null) {
		const nextMax = resolveOfferingMaxParticipants(params.mapped.maxParticipants, params.knobs);
		if (params.existing.mongoMaxParticipants == null || nextMax > params.existing.row.maxParticipants) {
			params.existing.row.maxParticipants = nextMax;
			params.existing.row.minParticipants = Math.min(params.knobs.minParticipants, nextMax);
			params.existing.mongoMaxParticipants = params.mapped.maxParticipants;
		}
	}
	if (params.existing.row.costCenter == null && params.mapped.costCenter != null) {
		params.existing.row.costCenter = params.mapped.costCenter;
	}
	const idMap = mapOfferingOptionIds({
		idMap: params.idMap,
		courseOid: params.mapped.mongoOid,
		options: params.existing.row.options,
	});
	for (const reason of warningReasons) {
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
	offerings: Map<string, OfferingAccumulator>;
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

	const knobs = getOfferingKnobs(resolved.entry.lessonType, resolved.entry.offering);
	if (knobs == null) {
		recordCourseDocFailure(
			params.report,
			mapped.row.mongoOid,
			`Unknown offering ${resolved.entry.lessonType} / ${resolved.entry.offering}`,
		);
		return params.idMap;
	}

	const lessonTypeId = params.lessonTypeIds.get(resolved.entry.lessonType);
	if (lessonTypeId == null) {
		recordCourseDocFailure(params.report, mapped.row.mongoOid, `Unknown lesson type ${resolved.entry.lessonType}`);
		return params.idMap;
	}

	let idMap = setMappedId(params.idMap, 'lesson_type', mapped.row.mongoOid, lessonTypeId);
	const offeringKey = offeringKnobsKey(resolved.entry.lessonType, resolved.entry.offering);
	const offeringAllocated = allocateId(idMap, 'offering_name', offeringKey, params.createId);
	idMap = offeringAllocated.idMap;
	idMap = setMappedId(idMap, 'offering', mapped.row.mongoOid, offeringAllocated.id);

	const existing = params.offerings.get(offeringKey);
	if (existing) {
		return mergeExistingOffering({
			existing,
			mapped: mapped.row,
			knobs,
			idMap,
			createId: params.createId,
			report: params.report,
		});
	}

	return createOfferingFromCourseDoc({
		params,
		mapped: mapped.row,
		resolvedEntry: resolved.entry,
		knobs,
		lessonTypeId,
		offeringKey,
		offeringAllocated,
		idMap,
	});
}

function createOfferingFromCourseDoc(args: {
	params: CourseDocApplyState;
	mapped: MappedCourseRow;
	resolvedEntry: CourseCatalogEntry;
	knobs: NonNullable<ReturnType<typeof getOfferingKnobs>>;
	lessonTypeId: string;
	offeringKey: string;
	offeringAllocated: { id: string; created: boolean; idMap: MongoIdMap };
	idMap: MongoIdMap;
}): MongoIdMap {
	const maxParticipants = resolveOfferingMaxParticipants(args.mapped.maxParticipants, args.knobs);
	const options: OfferingOptionSqlRow[] = args.mapped.options.map((opt) => ({
		...opt,
		optionId: args.params.createId(),
	}));
	const sqlRow = buildOfferingSqlRow({
		entry: args.resolvedEntry,
		knobs: args.knobs,
		lessonTypeId: args.lessonTypeId,
		offeringId: args.offeringAllocated.id,
		costCenter: args.mapped.costCenter,
		maxParticipants,
		options,
		optionWarnings: [...args.mapped.optionWarnings],
	});
	args.params.offerings.set(args.offeringKey, { row: sqlRow, mongoMaxParticipants: args.mapped.maxParticipants });
	const idMap = mapOfferingOptionIds({ idMap: args.idMap, courseOid: args.mapped.mongoOid, options });
	recordOfferingCreateOrUpdate(args.params.report, args.offeringAllocated.created);
	for (const reason of courseRowWarningReasons(sqlRow)) {
		args.params.report.warnings.push({ oid: args.mapped.mongoOid, reason });
	}
	return idMap;
}

function recordOfferingCreateOrUpdate(report: CourseDocApplyState['report'], created: boolean): void {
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
 * Shared lesson_type uuid per subject, shared offering uuid per subject+offering.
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
	const offerings = new Map<string, OfferingAccumulator>();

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
		offerings,
		createId,
		settings,
		sourceToCanonical,
	});

	assignSortedReportKeys(report, skippedKeySet, ignoredKeySet);
	const sqlRows = [...offerings.values()].map((item) => item.row).sort(compareCourseSqlRows);
	return { idMap, sqlRows, report };
}
