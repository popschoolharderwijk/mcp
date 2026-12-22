export function getLessonGroupMembersPlaceholder(maxParticipants: number): string {
	if (maxParticipants <= 1) return 'Selecteer een leerling...';
	return `Voeg leerlingen toe (max. ${maxParticipants})...`;
}

export function formatLessonGroupMemberCount(count: number, maxParticipants: number): string {
	return `Geselecteerd: ${count} van ${maxParticipants}`;
}

export function formatIndicativeLessonRevenue(memberCount: number, priceYouthCents: number): string | null {
	if (memberCount === 0 || priceYouthCents <= 0) return null;
	return ((memberCount * priceYouthCents) / 100).toLocaleString('nl-NL', {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	});
}
