export function computeGroupMemberSyncPlan(
	existingMembers: { id: string; student_user_id: string; start_date: string }[],
	desiredMemberIds: string[],
): { toAdd: string[]; toRemove: { id: string; start_date: string }[] } {
	const existingMap = new Map(existingMembers.map((member) => [member.student_user_id, member]));
	const wanted = new Set(desiredMemberIds);
	const toAdd = desiredMemberIds.filter((memberId) => !existingMap.has(memberId));
	const toRemove = existingMembers
		.filter((member) => !wanted.has(member.student_user_id))
		.map((member) => ({ id: member.id, start_date: member.start_date }));
	return { toAdd, toRemove };
}
