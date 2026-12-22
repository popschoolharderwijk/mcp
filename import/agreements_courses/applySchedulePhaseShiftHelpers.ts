import { formatYmd } from '../shared/dateHelpers';
import { buildPersonDisplayNameByOid } from '../shared/personDisplayNameHelpers';
import type { ImportReport } from '../shared/reportHelpers';
import { buildAgendaLessonDatesByAgreementOid } from './agendaEventIndexHelpers';
import {
	detectSchedulePhaseShift,
	formatSchedulePhaseShiftInfoReason,
	type SchedulePhaseShift,
} from './detectSchedulePhaseShiftHelpers';
import type { AgreementCourseSqlRow, SchedulePhaseShiftDeviationSql } from './types';

type ApplySchedulePhaseShiftContext = {
	eventDocs: unknown[];
	teacherDocs: unknown[];
	studentDocs: unknown[];
	/** Import "today"; forward-window validation drops stale historical phase flips. */
	asOfYmd?: string;
};

type PersonNameByOid = ReadonlyMap<string, string>;

function phaseShiftDeviationForRow(
	row: AgreementCourseSqlRow,
	shift: { originalDate: string; actualDate: string },
): SchedulePhaseShiftDeviationSql | null {
	if (row.scheduledClassId == null) return null;
	return {
		sourceType: 'scheduled_class',
		sourceId: row.scheduledClassId,
		originalDate: shift.originalDate,
		actualDate: shift.actualDate,
		startTime: row.startTime,
	};
}

function unionAgendaDates(datesByAgreement: ReadonlyMap<string, string[]>, mongoOids: readonly string[]): string[] {
	const dates = new Set<string>();
	for (const oid of mongoOids) {
		for (const ymd of datesByAgreement.get(oid) ?? []) dates.add(ymd);
	}
	return [...dates].sort();
}

function collectMembersByScheduledClassId(
	rows: readonly AgreementCourseSqlRow[],
): Map<string, AgreementCourseSqlRow[]> {
	const membersByClass = new Map<string, AgreementCourseSqlRow[]>();
	for (const row of rows) {
		if (row.scheduledClassId == null) continue;
		const existing = membersByClass.get(row.scheduledClassId);
		if (existing) existing.push(row);
		else membersByClass.set(row.scheduledClassId, [row]);
	}
	return membersByClass;
}

function pickPrimaryMember(members: readonly AgreementCourseSqlRow[]): AgreementCourseSqlRow | null {
	return (
		[...members].sort((left, right) => {
			const byStart = left.startDate.localeCompare(right.startDate);
			if (byStart !== 0) return byStart;
			return left.mongoOid.localeCompare(right.mongoOid);
		})[0] ?? null
	);
}

function resolveClassScheduleEndDate(members: readonly AgreementCourseSqlRow[]): string | null {
	if (members.some((member) => member.endDate == null)) return null;
	return (
		[...members]
			.map((member) => member.endDate)
			.sort()
			.at(-1) ?? null
	);
}

function pushPhaseShiftInfo(
	report: ImportReport,
	row: AgreementCourseSqlRow,
	shift: SchedulePhaseShift,
	teacherNames: PersonNameByOid,
	studentNames: PersonNameByOid,
): void {
	report.infos.push({
		oid: row.mongoOid,
		reason: formatSchedulePhaseShiftInfoReason({
			shift,
			teacherName: teacherNames.get(row.teacherMongoOid) ?? 'unknown teacher',
			studentName: studentNames.get(row.studentMongoOid) ?? 'unknown student',
		}),
	});
}

function buildClassPhaseShiftDeviations(
	membersByClass: ReadonlyMap<string, AgreementCourseSqlRow[]>,
	datesByAgreement: ReadonlyMap<string, string[]>,
	asOfYmd: string,
	report: ImportReport,
	teacherNames: PersonNameByOid,
	studentNames: PersonNameByOid,
): Map<string, SchedulePhaseShiftDeviationSql> {
	const deviationByClassId = new Map<string, SchedulePhaseShiftDeviationSql>();
	for (const [scheduledClassId, members] of membersByClass) {
		const primary = pickPrimaryMember(members);
		if (!primary) continue;
		const shift = detectSchedulePhaseShift({
			startDate: primary.startDate,
			dayOfWeek: primary.dayOfWeek,
			frequency: primary.frequency,
			endDate: members.length === 1 ? primary.endDate : resolveClassScheduleEndDate(members),
			actualDates:
				members.length === 1
					? (datesByAgreement.get(primary.mongoOid) ?? [])
					: unionAgendaDates(
							datesByAgreement,
							members.map((member) => member.mongoOid),
						),
			asOfYmd,
		});
		if (shift == null) continue;

		const deviation = phaseShiftDeviationForRow(primary, shift);
		if (deviation == null) continue;
		deviationByClassId.set(scheduledClassId, deviation);
		pushPhaseShiftInfo(report, primary, shift, teacherNames, studentNames);
	}
	return deviationByClassId;
}

/**
 * Detect permanent Mongo agenda phase shifts and attach one spanning deviation
 * payload + INFO log line per scheduled class.
 */
export function applySchedulePhaseShiftsToAgreementRows(
	rows: AgreementCourseSqlRow[],
	report: ImportReport,
	context: ApplySchedulePhaseShiftContext,
): AgreementCourseSqlRow[] {
	const datesByAgreement = buildAgendaLessonDatesByAgreementOid(context.eventDocs);
	if (datesByAgreement.size === 0) {
		return rows.map((row) => ({ ...row, phaseShiftDeviation: row.phaseShiftDeviation ?? null }));
	}

	const asOfYmd = context.asOfYmd ?? formatYmd(new Date());
	const teacherNames = buildPersonDisplayNameByOid(context.teacherDocs);
	const studentNames = buildPersonDisplayNameByOid(context.studentDocs);
	const deviationByClassId = buildClassPhaseShiftDeviations(
		collectMembersByScheduledClassId(rows),
		datesByAgreement,
		asOfYmd,
		report,
		teacherNames,
		studentNames,
	);

	return rows.map((row) => {
		const deviation = row.scheduledClassId != null ? (deviationByClassId.get(row.scheduledClassId) ?? null) : null;
		return { ...row, phaseShiftDeviation: deviation };
	});
}
