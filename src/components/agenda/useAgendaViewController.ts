import type { AgendaViewProps } from '@/components/agenda/AgendaView';
import { useAgendaViewModel } from '@/components/agenda/useAgendaViewModel';
import { useAuth } from '@/hooks/useAuth';
import { resolveAgendaViewAccess } from '@/lib/agenda/agendaViewAccessHelpers';

export function useAgendaViewController({
	userId: viewUserId,
	canEdit: canEditProp,
	initialDate,
	initialView,
	initialEventId,
	initialTrialId,
	initialScrollToTime,
	onAgendaChanged,
}: AgendaViewProps = {}) {
	const { user, isPrivileged, isTeacher } = useAuth();
	const { effectiveUserId, canEdit, canManageAgenda } = resolveAgendaViewAccess({
		viewUserId,
		currentUserId: user?.id,
		canEditProp,
		isPrivileged,
		isTeacher,
		hasUser: !!user,
	});

	const viewModel = useAgendaViewModel({
		effectiveUserId,
		canEdit,
		canManageAgenda,
		isPrivileged,
		user: user ?? null,
		initialDate,
		initialView,
		initialEventId,
		initialTrialId,
		initialScrollToTime,
		onAgendaChanged,
	});

	return {
		...viewModel,
		agendaUserId: effectiveUserId,
		canEdit,
		canManageAgenda,
		user: user ?? null,
	};
}
