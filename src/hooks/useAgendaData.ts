import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppSettingsContext } from '@/components/AppSettingsProvider';
import type { CalendarEvent } from '@/components/agenda/types';
import { type AgendaReloadChangeSummary, countAgendaDataChanges } from '@/lib/agenda/agendaReloadDiffHelpers';
import type { LessonGroupInfo } from '@/lib/agenda/enrichAgendaEvent';
import {
	type AgendaDataState,
	buildAgendaDeviationIndexes,
	buildEnrichedAgendaEvents,
	createEmptyAgendaDataState,
	fetchAgendaDataState,
} from '@/lib/agenda/useAgendaDataHelpers';
import type { AgendaEventDeviationRow, AgendaEventRow } from '@/types/agenda-events';
import type { AgendaLessonAgreement } from '@/types/lesson-agreements';
import type { ProjectInfo } from '@/types/projects';

export type { LessonGroupInfo } from '@/lib/agenda/enrichAgendaEvent';

export interface UseAgendaDataResult {
	agendaEvents: AgendaEventRow[];
	deviations: AgendaEventDeviationRow[];
	deviationsByEventId: Map<string, Map<string, AgendaEventDeviationRow>>;
	recurringByEventId: Map<string, AgendaEventDeviationRow[]>;
	agreementsMap: Map<string, AgendaLessonAgreement>;
	participantCountByEventId: Map<string, number>;
	participantNamesByEventId: Map<string, string[]>;
	projectsMap: Map<string, ProjectInfo>;
	lessonGroupsMap: Map<string, LessonGroupInfo>;
	noLessonPeriods: AgendaDataState['noLessonPeriods'];
	loading: boolean;
	/** Silent refresh returns a change summary; initial `showLoading` loads return `null`. */
	loadData: (showLoading?: boolean) => Promise<AgendaReloadChangeSummary | null>;
	getEnrichedEvents: (currentDate: Date, effectiveUserId: string | undefined) => CalendarEvent[];
}

function resolveAgendaDataState(next: AgendaDataState | 'empty'): AgendaDataState {
	return next === 'empty' ? createEmptyAgendaDataState() : next;
}

export function useAgendaData(effectiveUserId: string | undefined): UseAgendaDataResult {
	const { settings } = useAppSettingsContext();
	const [state, setState] = useState<AgendaDataState>(createEmptyAgendaDataState);
	const [loading, setLoading] = useState(true);
	const stateRef = useRef(state);
	stateRef.current = state;

	const loadData = useCallback(
		async (showLoading = true) => {
			if (!effectiveUserId) return null;
			if (showLoading) setLoading(true);

			const prev = stateRef.current;
			const next = resolveAgendaDataState(await fetchAgendaDataState(effectiveUserId));
			const summary = showLoading ? null : countAgendaDataChanges(prev, next);
			setState(next);
			setLoading(false);
			return summary;
		},
		[effectiveUserId],
	);

	useEffect(() => {
		loadData();
	}, [loadData]);

	const { deviationsByEventId, recurringByEventId } = buildAgendaDeviationIndexes(state.deviations);
	const agreementsMap = new Map<string, AgendaLessonAgreement>(state.agreements.map((a) => [a.id, a]));

	const getEnrichedEvents = useCallback(
		(currentDate: Date, viewerUserId: string | undefined): CalendarEvent[] =>
			buildEnrichedAgendaEvents(state, currentDate, viewerUserId, settings.school_year),
		[state, settings.school_year],
	);

	return {
		agendaEvents: state.agendaEvents,
		deviations: state.deviations,
		deviationsByEventId,
		recurringByEventId,
		agreementsMap,
		participantCountByEventId: state.participantCountByEventId,
		participantNamesByEventId: state.participantNamesByEventId,
		projectsMap: state.projectsMap,
		lessonGroupsMap: state.lessonGroupsMap,
		noLessonPeriods: state.noLessonPeriods,
		loading,
		loadData,
		getEnrichedEvents,
	};
}
