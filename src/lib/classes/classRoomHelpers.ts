import { timeRangesOverlap, timeToMinutes } from '@/lib/time/time-range';

export interface ClassRoomOption {
	id: string;
	name: string;
	max_capacity: number;
	is_active: boolean;
}

export interface OccupyingRoomClass {
	id: string;
	room_id: string | null;
	day_of_week: number;
	start_time: string;
	start_date: string;
	end_date: string | null;
	duration_minutes: number;
	class_status: string;
}

const OCCUPYING_STATUSES = new Set(['forming', 'active', 'underfilled']);

export function defaultRoomIdFromSlotName(
	rooms: readonly ClassRoomOption[],
	roomName: string | null | undefined,
	maxParticipants: number,
): string | null {
	if (!roomName) return null;
	return roomsFittingClassCapacity(rooms, maxParticipants).find((room) => room.name === roomName)?.id ?? null;
}

export function roomsFittingClassCapacity(
	rooms: readonly ClassRoomOption[],
	maxParticipants: number,
): ClassRoomOption[] {
	return rooms.filter((room) => room.is_active && room.max_capacity >= maxParticipants);
}

export function roomFitsClassCapacity(room: ClassRoomOption | null, maxParticipants: number): boolean {
	if (!room) return true;
	return room.is_active && room.max_capacity >= maxParticipants;
}

export function roomIsFreeForClassSlot(params: {
	roomId: string | null;
	dayOfWeek: number;
	startTime: string;
	durationMinutes: number;
	startDate: string;
	endDate: string | null;
	occupyingClasses: readonly OccupyingRoomClass[];
	excludeClassId?: string | null;
}): boolean {
	if (!params.roomId) return true;
	const startMin = timeToMinutes(params.startTime);
	if (startMin == null) return false;
	const slot = {
		startMin,
		endMin: startMin + params.durationMinutes,
		rangeEnd: params.endDate ?? '9999-12-31',
	};
	return !params.occupyingClasses.some((occupying) => occupyingClassBlocksRoomSlot(occupying, params, slot));
}

function occupyingClassIsExcluded(occupying: OccupyingRoomClass, excludeClassId: string | null | undefined): boolean {
	if (!excludeClassId) return false;
	return occupying.id === excludeClassId;
}

function occupyingClassDateOverlaps(occupying: OccupyingRoomClass, startDate: string, rangeEnd: string): boolean {
	if (occupying.end_date && occupying.end_date < startDate) return false;
	return occupying.start_date <= rangeEnd;
}

function occupyingClassBlocksRoomSlot(
	occupying: OccupyingRoomClass,
	params: {
		roomId: string | null;
		dayOfWeek: number;
		startDate: string;
		excludeClassId?: string | null;
	},
	slot: { startMin: number; endMin: number; rangeEnd: string },
): boolean {
	if (occupying.room_id !== params.roomId) return false;
	if (occupyingClassIsExcluded(occupying, params.excludeClassId)) return false;
	if (occupying.day_of_week !== params.dayOfWeek) return false;
	if (!occupyingClassDateOverlaps(occupying, params.startDate, slot.rangeEnd)) return false;
	if (!OCCUPYING_STATUSES.has(occupying.class_status)) return false;
	const classStart = timeToMinutes(occupying.start_time);
	if (classStart == null) return false;
	return timeRangesOverlap(slot.startMin, slot.endMin, classStart, classStart + occupying.duration_minutes);
}
