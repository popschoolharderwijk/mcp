import { buildScheduleFrequencyMap } from '../courses/parseScheduleFrequenciesHelpers';
import { filterPrimaryDocsByAgreementCutoff } from '../shared/agreementCutoffHelpers';
import { buildImportBatch } from '../shared/buildImportBatchHelpers';
import type { ImportConverter } from '../shared/converterTypes';
import { buildAgendaLessonDatesByAgreementOid } from './agendaEventIndexHelpers';
import { applySchedulePhaseShiftsToAgreementRows } from './applySchedulePhaseShiftHelpers';
import { buildAgreementsCoursesSql } from './buildAgreementsCoursesSqlHelpers';
import { buildCoursePriceIndex } from './coursePriceIndexHelpers';
import {
	agreementCourseRowWarningReasons,
	buildCourseCatalogByOid,
	IGNORED_KEYS,
	MAPPED_KEYS,
	mapAgreementCourseDoc,
	setAgreementCourseCatalogByOid,
	setAgreementCoursePriceIndex,
	setAgreementScheduleFrequencyMap,
} from './mapAgreementCourseHelpers';
import { attachScheduledClassesToAgreementRows } from './scheduledClassImportHelpers';
import type { AgreementCourseSqlRow, MappedAgreementCourseRow } from './types';

export const agreementsCoursesConverter: ImportConverter<
	MappedAgreementCourseRow,
	AgreementCourseSqlRow,
	'agreements_courses'
> = {
	name: 'agreements_courses',
	entityType: 'lesson_agreement',
	mappedKeys: MAPPED_KEYS,
	ignoredKeys: IGNORED_KEYS,
	prepareContext(extraFileDocs) {
		const scheduleDocs = extraFileDocs['schedule_frequencies.jsonl'];
		const courseDocs = extraFileDocs['courses.jsonl'];
		setAgreementScheduleFrequencyMap(buildScheduleFrequencyMap(scheduleDocs));
		setAgreementCoursePriceIndex(buildCoursePriceIndex(courseDocs));
		setAgreementCourseCatalogByOid(buildCourseCatalogByOid(courseDocs));
	},
	buildBatch(primaryDocs, extraFileDocs, idMap, createId) {
		const docs = filterPrimaryDocsByAgreementCutoff(primaryDocs, extraFileDocs['schedule_frequencies.jsonl']);
		const batch = buildImportBatch(docs, agreementsCoursesConverter, idMap, createId);
		const eventDocs = extraFileDocs['c4s_agenda_events.jsonl'];
		const datesByAgreement = buildAgendaLessonDatesByAgreementOid(eventDocs);
		const attached = attachScheduledClassesToAgreementRows(batch.sqlRows, batch.idMap, createId, datesByAgreement);
		const withPhaseShifts = applySchedulePhaseShiftsToAgreementRows(attached.rows, batch.report, {
			eventDocs,
			teacherDocs: extraFileDocs['teachers.jsonl'],
			studentDocs: extraFileDocs['students.jsonl'],
		});
		return { idMap: attached.idMap, sqlRows: withPhaseShifts, report: batch.report };
	},
	mapDoc: mapAgreementCourseDoc,
	warningsForRow: agreementCourseRowWarningReasons,
	assignId: (row, id) => ({
		...row,
		agreementId: id,
		scheduledClassId: null,
		classSlotKey: null,
		phaseShiftDeviation: null,
	}),
	buildSql: buildAgreementsCoursesSql,
};
