/** Teacher occupancy and class-seat counts. No Deno/DB IO (Bun-testable). */

import { classHasFreeSeat, peakOverlappingClassSeats } from '../../../../src/lib/classes/classSeatHelpers.ts';
import { timeRangesOverlap, timeToMinutes } from '../../../../src/lib/time/time-range.ts';

export { classHasFreeSeat, peakOverlappingClassSeats };

export const TEACHER_OCCUPYING_CLASS_STATUSES = ['forming', 'active', 'underfilled'] as const;

type TeacherOccupyingClassStatus = (typeof TEACHER_OCCUPYING_CLASS_STATUSES)[number];

export interface OccupyingScheduledClass {
	id: string;
	day_of_week: number;
	start_time: string;
	start_date: string;
	end_date: string | null;
	duration_minutes: number;
	class_status: string;
}

function isTeacherOccupyingClassStatus(status: string): status is TeacherOccupyingClassStatus {
	return (TEACHER_OCCUPYING_CLASS_STATUSES as readonly string[]).includes(status);
}

function dayOfWeekFromDateStr(dateStr: string): number {
	return new Date(`${dateStr}T12:00:00`).getDay();
}

/** True when a occupying class covers the proposed date and time window. */
export function scheduledClassOverlapsSlot(
	scheduledClass: OccupyingScheduledClass,
	dateStr: string,
	slotStartMin: number,
	slotEndMin: number,
): boolean {
	if (!isTeacherOccupyingClassStatus(scheduledClass.class_status)) return false;
	if (scheduledClass.day_of_week !== dayOfWeekFromDateStr(dateStr)) return false;
	if (dateStr < scheduledClass.start_date) return false;
	if (scheduledClass.end_date !== null && dateStr > scheduledClass.end_date) return false;
	const classStart = timeToMinutes(scheduledClass.start_time);
	if (classStart === null) return false;
	return timeRangesOverlap(slotStartMin, slotEndMin, classStart, classStart + scheduledClass.duration_minutes);
}

export function classReadyToActivate(peakSeats: number, minParticipants: number, classStatus: string): boolean {
	if (classStatus === 'closed' || classStatus === 'active') return classStatus === 'active';
	return peakSeats >= minParticipants;
}

export function resolveAgreementSeatStartDate(today: string, classStartDate: string): string {
	return today > classStartDate ? today : classStartDate;
}

export function isClassOpenForSeating(classStatus: string): boolean {
	return classStatus !== 'closed';
}
