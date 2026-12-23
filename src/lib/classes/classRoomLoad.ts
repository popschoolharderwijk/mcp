import { supabase } from '@/integrations/supabase/client';
import {
	type ClassRoomOption,
	type OccupyingRoomClass,
	roomFitsClassCapacity,
	roomIsFreeForClassSlot,
} from '@/lib/classes/classRoomHelpers';

export async function loadClassRooms(): Promise<ClassRoomOption[]> {
	const { data } = await supabase
		.from('rooms')
		.select('id, name, max_capacity, is_active')
		.eq('is_active', true)
		.order('name');
	return data ?? [];
}

async function loadOccupyingRoomClasses(): Promise<OccupyingRoomClass[]> {
	const { data } = await supabase
		.from('scheduled_classes')
		.select('id, room_id, day_of_week, start_time, start_date, end_date, duration_minutes, class_status')
		.in('class_status', ['forming', 'active', 'underfilled']);
	return data ?? [];
}

async function classRoomSaveError(params: {
	roomId: string | null;
	maxParticipants: number;
	dayOfWeek: number;
	startTime: string;
	durationMinutes: number;
	startDate: string;
	endDate: string | null;
	excludeClassId?: string | null;
}): Promise<string | null> {
	if (!params.roomId) return null;
	const rooms = await loadClassRooms();
	const room = rooms.find((item) => item.id === params.roomId) ?? null;
	if (!roomFitsClassCapacity(room, params.maxParticipants)) {
		return 'Dit lokaal is te klein voor de klas';
	}
	const occupying = await loadOccupyingRoomClasses();
	if (
		!roomIsFreeForClassSlot({
			roomId: params.roomId,
			dayOfWeek: params.dayOfWeek,
			startTime: params.startTime,
			durationMinutes: params.durationMinutes,
			startDate: params.startDate,
			endDate: params.endDate,
			occupyingClasses: occupying,
			excludeClassId: params.excludeClassId,
		})
	) {
		return 'Dit lokaal is bezet op het gekozen tijdslot';
	}
	return null;
}

export async function classRoomSaveErrorForLessonForm(params: {
	lessonFormId: string;
	roomId: string | null;
	dayOfWeek: number;
	startTime: string;
	durationMinutes: number;
	startDate: string;
	endDate: string | null;
	excludeClassId?: string | null;
}): Promise<string | null> {
	const { data: lessonForm } = await supabase
		.from('lesson_forms')
		.select('max_participants')
		.eq('id', params.lessonFormId)
		.maybeSingle();
	return classRoomSaveError({
		roomId: params.roomId,
		maxParticipants: lessonForm?.max_participants ?? 1,
		dayOfWeek: params.dayOfWeek,
		startTime: params.startTime,
		durationMinutes: params.durationMinutes,
		startDate: params.startDate,
		endDate: params.endDate,
		excludeClassId: params.excludeClassId,
	});
}
