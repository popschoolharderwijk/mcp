import type { ImportConverter } from '../shared/converterTypes';
import { buildCoursesBatch } from './buildCoursesBatchHelpers';
import { buildCoursesSql } from './buildCoursesSqlHelpers';
import {
	courseRowWarningReasons,
	IGNORED_KEYS,
	MAPPED_KEYS,
	mapCourseDoc,
	setCourseScheduleFrequencyMap,
} from './mapCourseHelpers';
import { buildScheduleFrequencyMap } from './parseScheduleFrequenciesHelpers';
import type { CourseSqlRow, MappedCourseRow } from './types';

export const coursesConverter: ImportConverter<MappedCourseRow, CourseSqlRow, 'courses'> = {
	name: 'courses',
	entityType: 'lesson_type',
	mappedKeys: MAPPED_KEYS,
	ignoredKeys: IGNORED_KEYS,
	prepareContext(extraFileDocs) {
		setCourseScheduleFrequencyMap(buildScheduleFrequencyMap(extraFileDocs['schedule_frequencies.jsonl']));
	},
	buildBatch(primaryDocs, _extraFileDocs, idMap, createId) {
		return buildCoursesBatch(primaryDocs, idMap, createId);
	},
	mapDoc: mapCourseDoc,
	warningsForRow: courseRowWarningReasons,
	assignId: (row) => ({
		lessonTypeId: '',
		lessonTypeName: row.name,
		description: null,
		icon: 'LuMusic',
		color: '#0EA5E9',
		costCenter: row.costCenter,
		offeringId: '',
		offeringName: '',
		paymentMode: 'subscription',
		minParticipants: 1,
		maxParticipants: 1,
		eventMode: 'recurring',
		seriesLessonCount: null,
		emptyClassPolicy: 'close',
		signupPolicy: 'staff_assigned',
		minAge: null,
		maxAge: null,
		options: row.options.map((opt) => ({ ...opt, optionId: '' })),
		optionWarnings: row.optionWarnings,
	}),
	buildSql: buildCoursesSql,
};
