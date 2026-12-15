import { LuLoaderCircle } from 'react-icons/lu';
import { TrialLessonSlotPicker } from '@/components/trial-lessons/TrialLessonSlotPicker';
import { Button } from '@/components/ui/button';
import { DateOfBirthField } from '@/components/ui/date-of-birth-field';
import { DatePicker } from '@/components/ui/date-picker';
import { ExistingOrNewUserSelect } from '@/components/ui/existing-or-new-user-select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { type LessonTypeOption, LessonTypeSelect } from '@/components/ui/lesson-type-select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Textarea } from '@/components/ui/textarea';
import { UserDisplay } from '@/components/ui/user-display';
import type { FreeSlotForTeacher } from '@/lib/agreementSlots';
import type { TrialLessonSchedulingTeacher } from '@/lib/trial-lessons/loadTrialLessonSchedulingData';
import {
	canSubmitScheduleTrialLesson,
	type ScheduleTrialLessonSignupRequestPrefill,
} from '@/lib/trial-lessons/scheduleTrialLessonHelpers';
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
	hasLessonType: boolean;
	loading: boolean;
	slotsGroupedByDate: Map<string, FreeSlotForTeacher[]>;
	teachers: Map<string, TrialLessonSchedulingTeacher>;
	selected: FreeSlotForTeacher | null;
	onSelectSlot: (slot: FreeSlotForTeacher) => void;
}

function ScheduleTrialLessonSlotsPanel({
	hasLessonType,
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
					{!hasLessonType ? (
						<div className="p-6 text-center text-sm text-muted-foreground">Kies eerst een lestype.</div>
					) : loading ? (
						<div className="flex items-center justify-center gap-2 p-6 text-sm text-muted-foreground">
							<LuLoaderCircle className="h-4 w-4 animate-spin" />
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

function ScheduleTrialLessonSignupStudent({
	signupRequest,
}: {
	signupRequest: ScheduleTrialLessonSignupRequestPrefill;
}) {
	return (
		<div>
			<Label>Leerling</Label>
			<div className="mt-1">
				<UserDisplay
					kind="student"
					profile={{
						user_id: signupRequest.student_user_id ?? undefined,
						first_name: signupRequest.first_name,
						last_name: signupRequest.last_name,
						email: signupRequest.email,
						avatar_url: signupRequest.avatar_url,
					}}
					showEmail
				/>
			</div>
		</div>
	);
}

interface ScheduleTrialLessonFormBodyProps {
	signupRequest?: ScheduleTrialLessonSignupRequestPrefill | null;
	selectedStudentUserId: string | null;
	studentDateOfBirth: string | null;
	lessonTypeId: string | null;
	lessonTypes: LessonTypeOption[];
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
	onStudentDateOfBirthChange: (value: string | null) => void;
	onLessonTypeChange: (value: string | null) => void;
	onFromDateChange: (value: string) => void;
	onToDateChange: (value: string) => void;
	onDurationChange: (value: number) => void;
	onNotesChange: (value: string) => void;
	onSelectSlot: (slot: FreeSlotForTeacher) => void;
	onCancel: () => void;
}

function ScheduleTrialLessonFormPrimaryFields({
	signupRequest,
	selectedStudentUserId,
	studentDateOfBirth,
	lessonTypeId,
	lessonTypes,
	fromDate,
	toDate,
	duration,
	onSelectedStudentChange,
	onStudentDateOfBirthChange,
	onLessonTypeChange,
	onFromDateChange,
	onToDateChange,
	onDurationChange,
}: Pick<
	ScheduleTrialLessonFormBodyProps,
	| 'signupRequest'
	| 'selectedStudentUserId'
	| 'studentDateOfBirth'
	| 'lessonTypeId'
	| 'lessonTypes'
	| 'fromDate'
	| 'toDate'
	| 'duration'
	| 'onSelectedStudentChange'
	| 'onStudentDateOfBirthChange'
	| 'onLessonTypeChange'
	| 'onFromDateChange'
	| 'onToDateChange'
	| 'onDurationChange'
>) {
	return (
		<>
			{signupRequest ? (
				<ScheduleTrialLessonSignupStudent signupRequest={signupRequest} />
			) : (
				<>
					<ExistingOrNewUserSelect
						value={selectedStudentUserId}
						onChange={onSelectedStudentChange}
						filter="all"
						placeholder="Selecteer bestaande gebruiker..."
						label="Leerling"
						required
					/>
					{selectedStudentUserId ? (
						<DateOfBirthField
							id="schedule-trial-dob"
							label="Geboortedatum *"
							value={studentDateOfBirth}
							onChange={onStudentDateOfBirthChange}
							required
						/>
					) : null}
				</>
			)}
			<div>
				<Label>Lestype</Label>
				<LessonTypeSelect
					options={lessonTypes}
					value={lessonTypeId}
					onChange={onLessonTypeChange}
					placeholder="Selecteer lestype..."
				/>
			</div>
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
	signupRequest,
	selectedStudentUserId,
	studentDateOfBirth,
	lessonTypeId,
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
	| 'signupRequest'
	| 'selectedStudentUserId'
	| 'studentDateOfBirth'
	| 'lessonTypeId'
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
	const hasSignupRequest = Boolean(signupRequest);
	const hasLessonType = Boolean(lessonTypeId);
	return (
		<>
			<ScheduleTrialLessonSlotsPanel
				hasLessonType={hasLessonType}
				loading={loading}
				slotsGroupedByDate={slotsGroupedByDate}
				teachers={teachers}
				selected={selected}
				onSelectSlot={onSelectSlot}
			/>
			<div>
				<Label>Opmerkingen</Label>
				<Textarea value={notes} onChange={(e) => onNotesChange(e.target.value)} rows={3} />
			</div>
			<ScheduleTrialLessonFormActions
				submitting={submitting}
				canSubmit={canSubmitScheduleTrialLesson({
					hasSignupRequest,
					lessonTypeId,
					selectedStudentUserId,
					studentDateOfBirth,
					selected,
				})}
				onCancel={onCancel}
			/>
		</>
	);
}
