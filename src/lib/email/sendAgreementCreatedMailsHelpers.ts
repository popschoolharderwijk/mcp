export const UNKNOWN_ROOM_LABEL = 'Lokaal onbekend';

export function agreementRoomDisplayLabel(roomName: string | null | undefined): string {
	const name = roomName?.trim() ?? '';
	if (!name) return UNKNOWN_ROOM_LABEL;
	return name;
}

export function agreementRoomNameFromJoin(rooms: { name: string } | { name: string }[] | null): string | null {
	if (Array.isArray(rooms)) return rooms[0]?.name ?? null;
	return rooms?.name ?? null;
}

interface AgreementMailAvailabilitySlot {
	start_time: string;
	end_time: string;
	room_name: string | null;
}

function clockToMinutes(time: string): number | null {
	const match = /^(\d{1,2}):(\d{2})/.exec(time);
	if (!match) return null;
	const hours = Number(match[1]);
	const minutes = Number(match[2]);
	if (hours > 23 || minutes > 59) return null;
	return hours * 60 + minutes;
}

export function resolveAgreementRoomName(
	slots: readonly AgreementMailAvailabilitySlot[],
	lessonStart: string,
): string | null {
	const start = clockToMinutes(lessonStart);
	if (start === null) return null;

	let chosenName: string | null = null;
	let chosenStart = -1;
	for (const slot of slots) {
		const slotStart = clockToMinutes(slot.start_time);
		const slotEnd = clockToMinutes(slot.end_time);
		if (slotStart === null || slotEnd === null) continue;
		if (start < slotStart || start >= slotEnd) continue;
		if (slotStart < chosenStart) continue;
		chosenName = slot.room_name;
		chosenStart = slotStart;
	}

	const name = chosenName?.trim() ?? '';
	return name.length > 0 ? name : null;
}

export function resolveAgreementRoomLabel(
	slots: readonly AgreementMailAvailabilitySlot[],
	lessonStart: string,
): string {
	return agreementRoomDisplayLabel(resolveAgreementRoomName(slots, lessonStart));
}
