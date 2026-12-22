import { describe, expect, it } from 'bun:test';
import {
	defaultRoomIdFromSlotName,
	roomFitsClassCapacity,
	roomIsFreeForClassSlot,
	roomsFittingClassCapacity,
} from '../../../src/lib/classes/classRoomHelpers';

const blue = { id: 'blue', name: 'Blauwe kamer', max_capacity: 3, is_active: true };
const hall = { id: 'hall', name: 'Zwarte zaal', max_capacity: 10, is_active: true };
const inactive = { id: 'old', name: 'Oud lokaal', max_capacity: 20, is_active: false };

describe('roomsFittingClassCapacity', () => {
	it('drops rooms whose capacity is below the class max and inactive rooms', () => {
		expect(roomsFittingClassCapacity([blue, hall, inactive], 8)).toEqual([hall]);
	});
});

describe('roomFitsClassCapacity', () => {
	it('accepts a missing room because room assignment is optional', () => {
		expect(roomFitsClassCapacity(null, 8)).toBe(true);
	});

	it('rejects a room smaller than the class max', () => {
		expect(roomFitsClassCapacity(blue, 8)).toBe(false);
	});
});

describe('defaultRoomIdFromSlotName', () => {
	it('picks the availability room when it fits the class', () => {
		expect(defaultRoomIdFromSlotName([blue, hall], 'Zwarte zaal', 8)).toBe('hall');
	});

	it('leaves the room empty when the availability room is too small', () => {
		expect(defaultRoomIdFromSlotName([blue, hall], 'Blauwe kamer', 8)).toBeNull();
	});
});

describe('roomIsFreeForClassSlot', () => {
	const occupying = [
		{
			id: 'cls-1',
			room_id: 'hall',
			day_of_week: 1,
			start_time: '14:00',
			start_date: '2026-09-01',
			end_date: null,
			duration_minutes: 60,
			class_status: 'active',
		},
	];

	it('rejects a second class in the same room at an overlapping time', () => {
		expect(
			roomIsFreeForClassSlot({
				roomId: 'hall',
				dayOfWeek: 1,
				startTime: '14:30',
				durationMinutes: 60,
				startDate: '2026-09-01',
				endDate: null,
				occupyingClasses: occupying,
			}),
		).toBe(false);
	});

	it('allows the same room on a different weekday', () => {
		expect(
			roomIsFreeForClassSlot({
				roomId: 'hall',
				dayOfWeek: 2,
				startTime: '14:00',
				durationMinutes: 60,
				startDate: '2026-09-01',
				endDate: null,
				occupyingClasses: occupying,
			}),
		).toBe(true);
	});

	it('ignores the class being edited', () => {
		expect(
			roomIsFreeForClassSlot({
				roomId: 'hall',
				dayOfWeek: 1,
				startTime: '14:00',
				durationMinutes: 60,
				startDate: '2026-09-01',
				endDate: null,
				occupyingClasses: occupying,
				excludeClassId: 'cls-1',
			}),
		).toBe(true);
	});
});
