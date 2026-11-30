import { LuLoader } from 'react-icons/lu';
import { TrialLessonSlotPicker } from '@/components/trial-lessons/TrialLessonSlotPicker';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { ExistingOrNewUserSelect } from '@/components/ui/existing-or-new-user-select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import type { FreeSlotForTeacher } from '@/lib/agreementSlots';
import type { TrialLessonSchedulingTeacher } from '@/lib/trial-lessons/loadTrialLessonSchedulingData';
import type { User } from '@/types/users';

interface ScheduleTrialLessonDateFieldsProps {
	fromDate: string;
	toDate: string;
	duration: number;
	onFromDateChange: (value: string) => void;
	onToDateChange: (value: string) => void;
	onDurationChange: (value: number) => void;
}

function ScheduleTrialLessonDateFields({
	fromDate,
	toDate,
	duration,
	onFromDateChange,
	onToDateChange,
	onDurationChange,
}: ScheduleTrialLessonDateFieldsProps) {
	return (
		<div className="grid grid-cols-3 gap-3">
			<div>
				<Label>Van</Label>
				<DatePicker value={fromDate || null} onChange={(value) => onFromDateChange(value ?? '')} />
			</div>
			<div>
				<Label>Tot</Label>
				<DatePicker value={toDate || null} onChange={(value) => onToDateChange(value ?? '')} />
			</div>
			<div>
				<Label>Duur (min)</Label>
				<Input
					type="number"
					min={15}
					step={15}
					value={duration}
					onChange={(e) => onDurationChange(Number(e.target.value))}
					required
				/>
			</div>
		</div>
	);
}

interface ScheduleTrialLessonSlotsPanelProps {
	loading: boolean;
	slotsGroupedByDate: Map<string, FreeSlotForTeacher[]>;
	teachers: Map<string, TrialLessonSchedulingTeacher>;
	selected: FreeSlotForTeacher | null;
	onSelectSlot: (slot: FreeSlotForTeacher) => void;
}

function ScheduleTrialLessonSlotsPanel({
	loading,
	slotsGroupedByDate,
	teachers,
	selected,
	onSelectSlot,
}: ScheduleTrialLessonSlotsPanelProps) {
	return (
		<div>
			<Label>Beschikbare tijdsloten</Label>
			<div className="rounded-md border">
				<ScrollArea className="h-72">
					{loading ? (
						<div className="flex items-center justify-center gap-2 p-6 text-sm text-muted-foreground">
							<LuLoader className="h-4 w-4 animate-spin" />
							Slots laden…
						</div>
					) : slotsGroupedByDate.size === 0 ? (
						<div className="p-6 text-center text-sm text-muted-foreground">
							Geen vrije tijdsloten in deze periode.
						</div>
					) : (
						<TrialLessonSlotPicker
							slotsGroupedByDate={slotsGroupedByDate}
							teachers={teachers}
							selected={selected}
							onSelect={onSelectSlot}
						/>
					)}
				</ScrollArea>
			</div>
		</div>
	);
}

interface ScheduleTrialLessonFormActionsProps {
	submitting: boolean;
	canSubmit: boolean;
	onCancel: () => void;
}

function ScheduleTrialLessonFormActions({ submitting, canSubmit, onCancel }: ScheduleTrialLessonFormActionsProps) {
	return (
		<div className="flex justify-end gap-2">
			<Button type="button" variant="outline" onClick={onCancel}>
				Annuleren
			</Button>
			<Button type="submit" disabled={submitting || !canSubmit}>
				{submitting ? 'Inplannen…' : 'Proefles inplannen'}
			</Button>
		</div>
	);
}

export interface ScheduleTrialLessonFormBodyProps {
	hasSignupRequest: boolean;
	selectedStudentUserId: string | null;
	fromDate: string;
	toDate: string;
	duration: number;
	notes: string;
	loading: boolean;
	submitting: boolean;
	selected: FreeSlotForTeacher | null;
	slotsGroupedByDate: Map<string, FreeSlotForTeacher[]>;
	teachers: Map<string, TrialLessonSchedulingTeacher>;
	onSelectedStudentChange: (user: User | null) => void;
	onFromDateChange: (value: string) => void;
	onToDateChange: (value: string) => void;
	onDurationChange: (value: number) => void;
	onNotesChange: (value: string) => void;
	onSelectSlot: (slot: FreeSlotForTeacher) => void;
	onCancel: () => void;
}

function ScheduleTrialLessonFormPrimaryFields({
	hasSignupRequest,
	selectedStudentUserId,
	fromDate,
	toDate,
	duration,
	onSelectedStudentChange,
	onFromDateChange,
	onToDateChange,
	onDurationChange,
}: Pick<
	ScheduleTrialLessonFormBodyProps,
	| 'hasSignupRequest'
	| 'selectedStudentUserId'
	| 'fromDate'
	| 'toDate'
	| 'duration'
	| 'onSelectedStudentChange'
	| 'onFromDateChange'
	| 'onToDateChange'
	| 'onDurationChange'
>) {
	return (
		<>
			{!hasSignupRequest && (
				<ExistingOrNewUserSelect
					value={selectedStudentUserId}
					onChange={onSelectedStudentChange}
					filter="all"
					placeholder="Selecteer bestaande gebruiker..."
					label="Leerling"
					required
				/>
			)}
			<ScheduleTrialLessonDateFields
				fromDate={fromDate}
				toDate={toDate}
				duration={duration}
				onFromDateChange={onFromDateChange}
				onToDateChange={onToDateChange}
				onDurationChange={onDurationChange}
			/>
		</>
	);
}

export function ScheduleTrialLessonFormBody(props: ScheduleTrialLessonFormBodyProps) {
	return (
		<>
			<ScheduleTrialLessonFormPrimaryFields {...props} />
			<ScheduleTrialLessonFormSecondaryFields {...props} />
		</>
	);
}

function ScheduleTrialLessonFormSecondaryFields({
	hasSignupRequest,
	selectedStudentUserId,
	loading,
	submitting,
	selected,
	slotsGroupedByDate,
	teachers,
	notes,
	onNotesChange,
	onSelectSlot,
	onCancel,
}: Pick<
	ScheduleTrialLessonFormBodyProps,
	| 'hasSignupRequest'
	| 'selectedStudentUserId'
	| 'loading'
	| 'submitting'
	| 'selected'
	| 'slotsGroupedByDate'
	| 'teachers'
	| 'notes'
	| 'onNotesChange'
	| 'onSelectSlot'
	| 'onCancel'
>) {
	const canSubmit = Boolean(selected) && (hasSignupRequest || Boolean(selectedStudentUserId));
	return (
		<>
			<ScheduleTrialLessonSlotsPanel
				loading={loading}
				slotsGroupedByDate={slotsGroupedByDate}
				teachers={teachers}
				selected={selected}
				onSelectSlot={onSelectSlot}
			/>
			<div>
				<Label>Notitie</Label>
				<Input value={notes} onChange={(e) => onNotesChange(e.target.value)} />
			</div>
			<ScheduleTrialLessonFormActions submitting={submitting} canSubmit={canSubmit} onCancel={onCancel} />
		</>
	);
}
