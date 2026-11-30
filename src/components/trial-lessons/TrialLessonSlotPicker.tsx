import { UserDisplayStatic } from '@/components/ui/user-display';
import type { FreeSlotForTeacher } from '@/lib/agreementSlots';
import { agreementRoomDisplayLabel } from '@/lib/email/sendAgreementCreatedMailsHelpers';
import type { TrialLessonSchedulingTeacher } from '@/lib/trial-lessons/loadTrialLessonSchedulingData';
import { formatTrialLessonDateHeader } from '@/lib/trial-lessons/scheduleTrialLessonHelpers';
import { getTrialLessonSlotKey, isTrialLessonSlotSelected } from '@/lib/trial-lessons/scheduleTrialLessonSlotHelpers';

interface TrialLessonSlotPickerProps {
	slotsGroupedByDate: Map<string, FreeSlotForTeacher[]>;
	teachers: Map<string, TrialLessonSchedulingTeacher>;
	selected: FreeSlotForTeacher | null;
	onSelect: (slot: FreeSlotForTeacher) => void;
}

const UNKNOWN_TEACHER_PROFILE = {
	first_name: null,
	last_name: null,
	email: 'Onbekende docent',
	avatar_url: null,
};

function resolveTrialLessonSlotRowClassName(isSelected: boolean): string {
	return `flex w-full items-center gap-3 px-3 py-2 text-left text-sm transition-colors hover:bg-accent ${
		isSelected ? 'bg-accent' : ''
	}`;
}

function TrialLessonSlotRow({
	slot,
	teacher,
	isSelected,
	onSelect,
}: {
	slot: FreeSlotForTeacher;
	teacher: TrialLessonSchedulingTeacher | undefined;
	isSelected: boolean;
	onSelect: (slot: FreeSlotForTeacher) => void;
}) {
	return (
		<li>
			<button
				type="button"
				onClick={() => onSelect(slot)}
				className={resolveTrialLessonSlotRowClassName(isSelected)}
			>
				<span className="min-w-28 shrink-0">
					<span className="block font-mono tabular-nums">
						{slot.start_time.slice(0, 5)}–{slot.end_time.slice(0, 5)}
					</span>
					<span className="block text-xs text-muted-foreground">
						{agreementRoomDisplayLabel(slot.room_name)}
					</span>
				</span>
				<div className="min-w-0 flex-1">
					<UserDisplayStatic profile={teacher ?? UNKNOWN_TEACHER_PROFILE} />
				</div>
			</button>
		</li>
	);
}

export function TrialLessonSlotPicker({
	slotsGroupedByDate,
	teachers,
	selected,
	onSelect,
}: TrialLessonSlotPickerProps) {
	return (
		<div className="divide-y">
			{Array.from(slotsGroupedByDate.entries()).map(([date, slots]) => (
				<div key={date}>
					<div className="sticky top-0 z-10 bg-muted px-3 py-1.5 text-xs font-medium text-muted-foreground">
						{formatTrialLessonDateHeader(date)}
					</div>
					<ul className="divide-y">
						{slots.map((slot) => (
							<TrialLessonSlotRow
								key={getTrialLessonSlotKey(slot)}
								slot={slot}
								teacher={teachers.get(slot.teacher_user_id)}
								isSelected={isTrialLessonSlotSelected(selected, slot)}
								onSelect={onSelect}
							/>
						))}
					</ul>
				</div>
			))}
		</div>
	);
}
