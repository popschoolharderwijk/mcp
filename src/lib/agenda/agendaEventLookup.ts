import type { AgendaEventRow } from '@/types/agenda-events';
import type { AgendaAgreementLike } from './moveAgendaEvent';

type AgendaOpResult = { ok: true; message: string } | { ok: false; message: string };

export function lookupAgendaEvent(
	eventId: string | undefined | null,
	agendaEvents: AgendaEventRow[],
): { event: AgendaEventRow } | AgendaOpResult {
	if (!eventId) return { ok: false, message: 'Geen afspraak' };
	const event = agendaEvents.find((e) => e.id === eventId);
	if (!event) return { ok: false, message: 'Afspraak niet gevonden' };
	return { event };
}

function findClassAgreement(
	agreementsMap: Map<string, AgendaAgreementLike>,
	classId: string,
): AgendaAgreementLike | null {
	const direct = agreementsMap.get(classId);
	if (direct) return direct;
	for (const agreement of agreementsMap.values()) {
		if (agreement.scheduled_class_id === classId) return agreement;
	}
	return null;
}

export function getAgendaLessonContext(agendaEvent: AgendaEventRow, agreementsMap: Map<string, AgendaAgreementLike>) {
	const isLessonEvent = agendaEvent.source_type === 'scheduled_class' && agendaEvent.source_id;
	const agreement = isLessonEvent ? findClassAgreement(agreementsMap, agendaEvent.source_id as string) : null;
	const baseStartTime = agreement ? agreement.start_time : agendaEvent.start_time;
	return { agreement, baseStartTime };
}

export function findAgreementsForClass<T extends { scheduled_class_id: string }>(
	agreements: Iterable<T>,
	classId: string,
): T[] {
	return [...agreements].filter((agreement) => agreement.scheduled_class_id === classId);
}
