import { useAppSettingsContext } from '@/components/AppSettingsProvider';
import { optionSnapshotFromLessonFormOption } from '@/components/agreements/wizard/useWizardOptionPrefill';
import type { WizardJoinableClass, WizardLessonForm } from '@/components/agreements/wizard/wizardDataHooks';
import type { WizardOptionSnapshot } from '@/components/agreements/wizard/wizardFormTypes';
import { LessonTypeOptionSelect } from '@/components/lesson-type-options/LessonTypeOptionSelect';
import { Label } from '@/components/ui/label';
import { type LessonTypeOption, LessonTypeSelect } from '@/components/ui/lesson-type-select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { UserSelectMultiple, UserSelectSingle } from '@/components/ui/user-select';
import { buildLessonOptionPriceSnapshot, type LessonOptionPriceSnapshot } from '@/lib/billing/ageTariff';
import { DAY_NAMES } from '@/lib/date/day-index';
import { getFrequencyLabel } from '@/lib/frequencies';
import { formatTime } from '@/lib/time/time-format';
import type { LessonFormOptionSnapshot } from '@/types/lesson-agreements';
import type { User } from '@/types/users';

function formatJoinableClassLabel(row: WizardJoinableClass): string {
	const seatsLeft = row.max_participants - row.seatsTaken;
	return `${DAY_NAMES[row.day_of_week]} ${formatTime(row.start_time)} · ${row.teacherName} · ${row.duration_minutes} min · ${getFrequencyLabel(row.frequency)} · ${seatsLeft} plaats${seatsLeft === 1 ? '' : 'en'} vrij`;
}

function WizardStudentPicker({
	maxParticipants,
	studentUserId,
	studentUserIds,
	onStudentUserIdChange,
	onUserChange,
	onStudentsChange,
}: {
	maxParticipants: number;
	studentUserId: string | null;
	studentUserIds: string[];
	onStudentUserIdChange: (userId: string | null) => void;
	onUserChange: (user: User | null) => void;
	onStudentsChange: (students: User[]) => void;
}) {
	if (maxParticipants <= 1) {
		return (
			<div className="space-y-2">
				<Label className="text-base">Leerling</Label>
				<UserSelectSingle
					value={studentUserId}
					onChange={(user) => {
						onStudentUserIdChange(user?.user_id ?? null);
						onUserChange(user);
						onStudentsChange(user ? [user] : []);
					}}
					filter="all"
					placeholder="Selecteer leerling..."
				/>
			</div>
		);
	}

	return (
		<div className="space-y-2">
			<Label className="text-base">Leerlingen (max. {maxParticipants})</Label>
			<UserSelectMultiple
				value={studentUserIds}
				onChange={onStudentsChange}
				max={maxParticipants}
				filter="all"
				placeholder="Selecteer leerlingen..."
			/>
			<p className="text-xs text-muted-foreground">
				Elke leerling krijgt een eigen overeenkomst op dezelfde klas. Minimaal één leerling; tot{' '}
				{maxParticipants} plaatsen.
			</p>
		</div>
	);
}

function formatWizardLessonFormAgeHint(offering: WizardLessonForm): string {
	if (!wizardOfferingHasAge(offering)) return '';
	return ` · ${offering.min_age ?? '…'}–${offering.max_age ?? '…'} jaar`;
}

function wizardOfferingHasAge(offering: WizardLessonForm): boolean {
	if (offering.min_age != null) return true;
	return offering.max_age != null;
}

function WizardLessonFormRadioList({
	offerings,
	lessonFormId,
	onOfferingChange,
}: {
	offerings: WizardLessonForm[];
	lessonFormId: string | null;
	onOfferingChange: (lessonFormId: string | null) => void;
}) {
	return (
		<RadioGroup
			value={lessonFormId ?? ''}
			onValueChange={(value) => onOfferingChange(value || null)}
			className="gap-3"
		>
			{offerings.map((offering) => (
				<div key={offering.id} className="flex items-start gap-2">
					<RadioGroupItem value={offering.id} id={`wizard-offering-${offering.id}`} />
					<Label htmlFor={`wizard-offering-${offering.id}`} className="font-normal leading-snug">
						{offering.name}
						<span className="block text-xs text-muted-foreground">
							{offering.min_participants}–{offering.max_participants} deelnemers
							{formatWizardLessonFormAgeHint(offering)}
						</span>
					</Label>
				</div>
			))}
		</RadioGroup>
	);
}

function WizardLessonFormPicker({
	offerings,
	lessonFormId,
	onOfferingChange,
}: {
	offerings: WizardLessonForm[];
	lessonFormId: string | null;
	onOfferingChange: (lessonFormId: string | null) => void;
}) {
	if (offerings.length === 0) {
		return <p className="text-sm text-muted-foreground">Geen lesvorm voor dit lestype.</p>;
	}

	if (offerings.length <= 5) {
		return (
			<WizardLessonFormRadioList
				offerings={offerings}
				lessonFormId={lessonFormId}
				onOfferingChange={onOfferingChange}
			/>
		);
	}

	return (
		<Select value={lessonFormId ?? ''} onValueChange={(value) => onOfferingChange(value || null)}>
			<SelectTrigger id="wizard-offering">
				<SelectValue placeholder="Selecteer lesvorm..." />
			</SelectTrigger>
			<SelectContent>
				{offerings.map((offering) => (
					<SelectItem key={offering.id} value={offering.id}>
						{offering.name}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}

function classSnapshot(row: WizardJoinableClass, lessonFormId: string | null): WizardOptionSnapshot {
	return {
		id: row.lesson_form_option_id,
		lesson_form_id: lessonFormId ?? '',
		duration_minutes: row.duration_minutes,
		frequency: row.frequency,
		price_youth_cents: row.price_youth_cents,
		price_adult_cents: row.price_adult_cents,
	};
}

function WizardJoinableClassPicker({
	classes,
	scheduledClassId,
	lessonFormId,
	onJoinableClassChange,
}: {
	classes: WizardJoinableClass[];
	scheduledClassId: string | null;
	lessonFormId: string | null;
	onJoinableClassChange: (scheduledClass: WizardJoinableClass | null, snapshot: WizardOptionSnapshot | null) => void;
}) {
	return (
		<RadioGroup
			value={scheduledClassId ?? ''}
			onValueChange={(value) => {
				const selected = classes.find((row) => row.id === value) ?? null;
				onJoinableClassChange(selected, selected ? classSnapshot(selected, lessonFormId) : null);
			}}
			className="gap-3"
		>
			{classes.map((row) => (
				<div key={row.id} className="flex items-start gap-2">
					<RadioGroupItem value={row.id} id={`wizard-class-${row.id}`} />
					<Label htmlFor={`wizard-class-${row.id}`} className="font-normal leading-snug">
						{formatJoinableClassLabel(row)}
					</Label>
				</div>
			))}
		</RadioGroup>
	);
}

function WizardJoinableClassSection({
	selectedOfferingId,
	joinExistingClass,
	joinableClasses,
	scheduledClassId,
	onJoinableClassChange,
}: {
	selectedOfferingId: string | null;
	joinExistingClass: boolean;
	joinableClasses: WizardJoinableClass[];
	scheduledClassId: string | null;
	onJoinableClassChange: (scheduledClass: WizardJoinableClass | null, snapshot: WizardOptionSnapshot | null) => void;
}) {
	if (!selectedOfferingId || !joinExistingClass || joinableClasses.length === 0) return null;
	return (
		<div className="space-y-3">
			<Label className="text-base">Bestaande klas</Label>
			<p className="text-xs text-muted-foreground">
				Kies een bestaande klas. Duur, frequentie en tijdslot liggen vast op de klas.
			</p>
			<WizardJoinableClassPicker
				classes={joinableClasses}
				scheduledClassId={scheduledClassId}
				lessonFormId={selectedOfferingId}
				onJoinableClassChange={onJoinableClassChange}
			/>
		</div>
	);
}

function resolveWizardOptionFromSnapshot(
	lessonTypeOptions: LessonFormOptionSnapshot[],
	snap: LessonOptionPriceSnapshot,
): LessonFormOptionSnapshot | undefined {
	return (
		(snap.id ? lessonTypeOptions.find((row) => row.id === snap.id) : undefined) ??
		lessonTypeOptions.find(
			(row) => row.duration_minutes === snap.duration_minutes && row.frequency === snap.frequency,
		)
	);
}

function wizardOptionSectionHidden(
	selectedOfferingId: string | null,
	joinExistingClass: boolean,
	optionCount: number,
): boolean {
	if (!selectedOfferingId) return true;
	if (joinExistingClass) return true;
	return optionCount === 0;
}

function WizardOptionSection({
	selectedOfferingId,
	joinExistingClass,
	lessonTypeOptions,
	selectedOptionSnapshot,
	dateOfBirth,
	startDate,
	ageThresholdYears,
	onOptionSnapshotChange,
}: {
	selectedOfferingId: string | null;
	joinExistingClass: boolean;
	lessonTypeOptions: LessonFormOptionSnapshot[];
	selectedOptionSnapshot: WizardOptionSnapshot | null;
	dateOfBirth: string | null | undefined;
	startDate: string;
	ageThresholdYears: number;
	onOptionSnapshotChange: (snap: WizardOptionSnapshot | null, option?: LessonFormOptionSnapshot | null) => void;
}) {
	if (wizardOptionSectionHidden(selectedOfferingId, joinExistingClass, lessonTypeOptions.length)) return null;
	return (
		<div className="space-y-3">
			<Label className="text-base" htmlFor="wizard-offering-option">
				Optie (duur, frequentie, prijs)
			</Label>
			<LessonTypeOptionSelect
				id="wizard-offering-option"
				options={lessonTypeOptions}
				value={
					selectedOptionSnapshot
						? buildLessonOptionPriceSnapshot(
								selectedOptionSnapshot,
								dateOfBirth,
								startDate,
								ageThresholdYears,
							)
						: null
				}
				onChange={(snap) => {
					if (!snap) {
						onOptionSnapshotChange(null, null);
						return;
					}
					const option = resolveWizardOptionFromSnapshot(lessonTypeOptions, snap);
					onOptionSnapshotChange(option ? optionSnapshotFromLessonFormOption(option) : null, option ?? null);
				}}
				dateOfBirth={dateOfBirth}
				onDate={startDate}
				ageThresholdYears={ageThresholdYears}
			/>
		</div>
	);
}

export interface UserStepCreateContentProps {
	selectedStudentUserId: string | null;
	studentUserIds: string[];
	selectedLessonTypeId: string | null;
	selectedOfferingId: string | null;
	scheduledClassId: string | null;
	lessonTypes: LessonTypeOption[];
	offerings: WizardLessonForm[];
	lessonTypeOptions: LessonFormOptionSnapshot[];
	joinableClasses: WizardJoinableClass[];
	joinExistingClass: boolean;
	maxParticipants: number;
	selectedOptionSnapshot: WizardOptionSnapshot | null;
	dateOfBirth: string | null | undefined;
	startDate: string;
	onStudentUserIdChange: (userId: string | null) => void;
	onUserChange: (user: User | null) => void;
	onStudentsChange: (students: User[]) => void;
	onLessonTypeChange: (lessonTypeId: string | null) => void;
	onOfferingChange: (lessonFormId: string | null) => void;
	onOptionSnapshotChange: (snap: WizardOptionSnapshot | null, option?: LessonFormOptionSnapshot | null) => void;
	onJoinableClassChange: (scheduledClass: WizardJoinableClass | null, snapshot: WizardOptionSnapshot | null) => void;
}

function UserStepOfferingBlock(props: {
	selectedLessonTypeId: string | null;
	offerings: WizardLessonForm[];
	selectedOfferingId: string | null;
	onOfferingChange: (lessonFormId: string | null) => void;
}) {
	if (!props.selectedLessonTypeId) return null;
	return (
		<div className="space-y-3">
			<Label className="text-base" htmlFor="wizard-offering">
				Lesvorm
			</Label>
			<WizardLessonFormPicker
				offerings={props.offerings}
				lessonFormId={props.selectedOfferingId}
				onOfferingChange={props.onOfferingChange}
			/>
		</div>
	);
}

function UserStepStudentBlock(props: {
	selectedOfferingId: string | null;
	maxParticipants: number;
	selectedStudentUserId: string | null;
	studentUserIds: string[];
	onStudentUserIdChange: (value: string | null) => void;
	onUserChange: (value: User | null) => void;
	onStudentsChange: (students: User[]) => void;
}) {
	if (!props.selectedOfferingId) return null;
	return (
		<WizardStudentPicker
			maxParticipants={props.maxParticipants}
			studentUserId={props.selectedStudentUserId}
			studentUserIds={props.studentUserIds}
			onStudentUserIdChange={props.onStudentUserIdChange}
			onUserChange={props.onUserChange}
			onStudentsChange={props.onStudentsChange}
		/>
	);
}

export function UserStepCreateContent(props: UserStepCreateContentProps) {
	const { settings } = useAppSettingsContext();
	return <UserStepCreateFields {...props} ageThresholdYears={settings.vat.age_threshold_years} />;
}

function UserStepCreateFields(props: UserStepCreateContentProps & { ageThresholdYears: number }) {
	return (
		<div id="wizard-step-user" className="space-y-6 py-6">
			<UserStepLessonTypeBlock
				lessonTypes={props.lessonTypes}
				selectedLessonTypeId={props.selectedLessonTypeId}
				onLessonTypeChange={props.onLessonTypeChange}
			/>
			<UserStepOfferingBlock
				selectedLessonTypeId={props.selectedLessonTypeId}
				offerings={props.offerings}
				selectedOfferingId={props.selectedOfferingId}
				onOfferingChange={props.onOfferingChange}
			/>
			<UserStepStudentBlock
				selectedOfferingId={props.selectedOfferingId}
				maxParticipants={props.maxParticipants}
				selectedStudentUserId={props.selectedStudentUserId}
				studentUserIds={props.studentUserIds}
				onStudentUserIdChange={props.onStudentUserIdChange}
				onUserChange={props.onUserChange}
				onStudentsChange={props.onStudentsChange}
			/>
			<WizardJoinableClassSection
				selectedOfferingId={props.selectedOfferingId}
				joinExistingClass={props.joinExistingClass}
				joinableClasses={props.joinableClasses}
				scheduledClassId={props.scheduledClassId}
				onJoinableClassChange={props.onJoinableClassChange}
			/>
			<WizardOptionSection
				selectedOfferingId={props.selectedOfferingId}
				joinExistingClass={props.joinExistingClass}
				lessonTypeOptions={props.lessonTypeOptions}
				selectedOptionSnapshot={props.selectedOptionSnapshot}
				dateOfBirth={props.dateOfBirth}
				startDate={props.startDate}
				ageThresholdYears={props.ageThresholdYears}
				onOptionSnapshotChange={props.onOptionSnapshotChange}
			/>
		</div>
	);
}

function UserStepLessonTypeBlock(props: {
	lessonTypes: UserStepCreateContentProps['lessonTypes'];
	selectedLessonTypeId: string | null;
	onLessonTypeChange: (lessonTypeId: string | null) => void;
}) {
	return (
		<div className="space-y-3">
			<Label className="text-base">Lestype</Label>
			<LessonTypeSelect
				options={props.lessonTypes}
				value={props.selectedLessonTypeId}
				onChange={props.onLessonTypeChange}
				placeholder="Selecteer lestype..."
			/>
		</div>
	);
}
