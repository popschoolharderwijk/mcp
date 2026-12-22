import { asFiniteNumber } from '../shared/numberHelpers';
import { extractMongoOid } from '../shared/parseMongoExportHelpers';
import { pickLatestCourseOptions, readFrequencyPriceEntries } from './courseOptionHelpers';
import type { CourseMapResult, ScheduleFrequencyEntry } from './types';

/** Mongo keys that `mapCourseDoc` reads into the import. */
export const MAPPED_KEYS = new Set([
	'_id',
	'code',
	'name',
	'ledgeraccount',
	'maxparticipants',
	'frequency_mnd_prices',
	'triallesson',
	'registrationform',
	'monthlyprice_05',
	'monthlyprice_10',
]);

/** Known Mongo keys that we intentionally do not import. */
export const IGNORED_KEYS = new Set(['price']);

let scheduleFrequencyMap: Map<string, ScheduleFrequencyEntry> = new Map();

export function setCourseScheduleFrequencyMap(map: Map<string, ScheduleFrequencyEntry>): void {
	scheduleFrequencyMap = map;
}

function asOptionalString(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const trimmed = value.trim();
	return trimmed.length > 0 ? trimmed : null;
}

/** Convert a Mongo course document into a mapped catalog row. */
export function mapCourseDoc(doc: unknown): CourseMapResult {
	if (doc === null || typeof doc !== 'object' || Array.isArray(doc)) {
		return { ok: false, oid: null, reason: 'Document is not an object' };
	}
	const record = doc as Record<string, unknown>;
	const oid = extractMongoOid(record._id);
	if (!oid) {
		return { ok: false, oid: null, reason: 'Missing _id' };
	}
	const name = asOptionalString(record.name);
	if (!name) {
		return { ok: false, oid, reason: 'Missing name' };
	}

	const { options, warnings } = pickLatestCourseOptions(
		readFrequencyPriceEntries(record.frequency_mnd_prices),
		scheduleFrequencyMap,
	);

	return {
		ok: true,
		row: {
			mongoOid: oid,
			name,
			costCenter: asOptionalString(record.ledgeraccount),
			maxParticipants: asFiniteNumber(record.maxparticipants),
			options,
			optionWarnings: warnings,
		},
	};
}

export function courseRowWarningReasons(row: { optionWarnings: string[] }): string[] {
	return [...row.optionWarnings];
}
