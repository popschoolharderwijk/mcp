import type { LessonFrequency } from '../courses/types';
import { lessonFormOptionMapKey } from '../shared/courseCatalogHelpers';
import { formatYmd } from '../shared/dateHelpers';
import { ensureMappedId, getMappedId, type MongoIdMap, setMappedId } from '../shared/idMapHelpers';
import type { AgreementCourseSqlRow } from './types';

/**
 * Biweekly phase for an anchor date on `dayOfWeek` (0–13 day-of-epoch bucket).
 * Same wall-clock slot on opposite biweekly weeks must not share one class.
 */
function biweeklyPhaseKey(phaseAnchorDate: string, dayOfWeek: number): string {
	const first = computeClassStartDate(phaseAnchorDate, dayOfWeek);
	const [year, month, day] = first.split('-').map(Number);
	const utcDay = Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
	return String(((utcDay % 14) + 14) % 14);
}

/**
 * Prefer the latest Mongo lesson date when present; otherwise the schedule slot date.
 * startDate alone splits classmates who joined on different calendar years of the same grid.
 */
function biweeklyPhaseAnchorDate(
	row: Pick<AgreementCourseSqlRow, 'mongoOid' | 'scheduleSlotDate'>,
	datesByAgreement?: ReadonlyMap<string, readonly string[]>,
): string {
	const dates = datesByAgreement?.get(row.mongoOid);
	if (dates != null && dates.length > 0) {
		return dates[dates.length - 1] ?? row.scheduleSlotDate;
	}
	return row.scheduleSlotDate;
}

/** Align YYYY-MM-DD to the next matching weekday (0=Sun … 6=Sat). */
export function computeClassStartDate(startDate: string, dayOfWeek: number): string {
	const start = new Date(`${startDate}T12:00:00`);
	const offset = (dayOfWeek - start.getDay() + 7) % 7;
	start.setDate(start.getDate() + offset);
	return formatYmd(start);
}

export type ImportScheduledClassRow = {
	scheduledClassId: string;
	lessonTypeId: string;
	lessonFormId: string;
	lessonFormOptionId: string;
	teacherUserId: string;
	dayOfWeek: number;
	startTime: string;
	durationMinutes: number;
	frequency: LessonFrequency;
	priceYouthCents: number;
	priceAdultCents: number;
	startDate: string;
	endDate: string | null;
	minAge: number | null;
	maxAge: number | null;
};

/** Stable id-map key for a scheduled class slot. Capacity 1 uses the agreement oid. */
export function scheduledClassSlotKey(
	row: Pick<
		AgreementCourseSqlRow,
		| 'mongoOid'
		| 'lessonFormMaxParticipants'
		| 'teacherUserId'
		| 'lessonFormId'
		| 'dayOfWeek'
		| 'startTime'
		| 'durationMinutes'
		| 'frequency'
		| 'scheduleSlotDate'
		| 'classMinAge'
		| 'classMaxAge'
	>,
	datesByAgreement?: ReadonlyMap<string, readonly string[]>,
): string {
	if (row.lessonFormMaxParticipants <= 1) {
		return `solo|${row.mongoOid}`;
	}
	const parts = [
		row.lessonFormMaxParticipants === 2 ? 'duo' : 'group',
		row.teacherUserId,
		row.lessonFormId,
		String(row.dayOfWeek),
		row.startTime,
		String(row.durationMinutes),
		row.frequency,
		row.classMinAge == null ? '' : String(row.classMinAge),
		row.classMaxAge == null ? '' : String(row.classMaxAge),
	];
	if (row.frequency === 'biweekly') {
		parts.push(biweeklyPhaseKey(biweeklyPhaseAnchorDate(row, datesByAgreement), row.dayOfWeek));
	}
	return parts.join('|');
}

function resolveClassDateRange(members: AgreementCourseSqlRow[]): {
	startDate: string;
	endDate: string | null;
} {
	const startDates = members.map((member) => member.startDate).sort();
	const startDate = startDates[0] ?? members[0].startDate;
	const endDates = members.map((member) => member.endDate);
	const endDate = endDates.every((value) => value != null) ? ([...endDates].sort().at(-1) ?? null) : null;
	return { startDate, endDate };
}

function ensureSynthesizedOptionIds(
	rows: AgreementCourseSqlRow[],
	idMap: MongoIdMap,
	createId: () => string,
): { rows: AgreementCourseSqlRow[]; idMap: MongoIdMap } {
	let nextMap = idMap;
	const nextRows = rows.map((row) => {
		if (row.lessonFormOptionId != null) return row;
		const key = lessonFormOptionMapKey(row.courseOid, row.durationMinutes, row.frequency);
		const existing = getMappedId(nextMap, 'lesson_form_option', key);
		if (existing != null) {
			return { ...row, lessonFormOptionId: existing, synthesizeLessonFormOption: true };
		}
		const lessonFormKey = `${row.lessonFormId}:${row.durationMinutes}:${row.frequency}`;
		const ensured = ensureMappedId(nextMap, 'lesson_form_option', lessonFormKey, createId);
		nextMap = ensured.map;
		nextMap = setMappedId(nextMap, 'lesson_form_option', key, ensured.id);
		return { ...row, lessonFormOptionId: ensured.id, synthesizeLessonFormOption: true };
	});
	return { rows: nextRows, idMap: nextMap };
}

/** Assign scheduled_class ids (solo / duo / group slot) and synthesized option ids. */
export function attachScheduledClassesToAgreementRows(
	rows: AgreementCourseSqlRow[],
	idMap: MongoIdMap,
	createId: () => string,
	datesByAgreement?: ReadonlyMap<string, readonly string[]>,
): { rows: AgreementCourseSqlRow[]; idMap: MongoIdMap; classes: ImportScheduledClassRow[] } {
	const withOptions = ensureSynthesizedOptionIds(rows, idMap, createId);
	let nextMap = withOptions.idMap;
	const membersBySlot = new Map<string, AgreementCourseSqlRow[]>();

	for (const row of withOptions.rows) {
		const key = row.classSlotKey ?? scheduledClassSlotKey(row, datesByAgreement);
		const existing = membersBySlot.get(key);
		if (existing) existing.push(row);
		else membersBySlot.set(key, [row]);
	}

	const classIdBySlot = new Map<string, string>();
	const classes: ImportScheduledClassRow[] = [];

	for (const [slotKey, members] of membersBySlot) {
		const ensured = ensureMappedId(nextMap, 'scheduled_class', slotKey, createId);
		nextMap = ensured.map;
		classIdBySlot.set(slotKey, ensured.id);

		const primary = members[0];
		const optionId = primary.lessonFormOptionId;
		if (optionId == null) continue;
		const { startDate, endDate } = resolveClassDateRange(members);
		classes.push({
			scheduledClassId: ensured.id,
			lessonTypeId: primary.lessonTypeId,
			lessonFormId: primary.lessonFormId,
			lessonFormOptionId: optionId,
			teacherUserId: primary.teacherUserId,
			dayOfWeek: primary.dayOfWeek,
			startTime: primary.startTime,
			durationMinutes: primary.durationMinutes,
			frequency: primary.frequency,
			priceYouthCents: primary.priceYouthCents,
			priceAdultCents: primary.priceAdultCents,
			startDate,
			endDate,
			minAge: primary.classMinAge,
			maxAge: primary.classMaxAge,
		});
	}

	const nextRows = withOptions.rows.map((row) => {
		const slotKey = row.classSlotKey ?? scheduledClassSlotKey(row, datesByAgreement);
		return {
			...row,
			scheduledClassId: classIdBySlot.get(slotKey) ?? null,
			classSlotKey: slotKey,
		};
	});

	return { rows: nextRows, idMap: nextMap, classes };
}
