import { type Dispatch, type ReactNode, type SetStateAction, useEffect, useState } from 'react';
import { LuLoaderCircle, LuTriangleAlert } from 'react-icons/lu';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/alert';
import {
	AlertDialog,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogMedia,
	AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ColorPicker } from '@/components/ui/color-picker';
import { DetailField, DetailFields } from '@/components/ui/detail-field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SubmitButton } from '@/components/ui/submit-button';
import { NAV_LABELS } from '@/config/nav-items';
import { supabase } from '@/integrations/supabase/client';
import type { NoLessonPeriodDateRange } from '@/lib/billing/lessonWeeksCheckHelpers';
import { schoolYearOverview } from '@/lib/billing/schoolYear';
import { MONTH_LABELS_NL } from '@/lib/date/month-labels';
import {
	AGENDA_SLOT_MINUTE_OPTIONS,
	agendaEndHourOptionsForStart,
	agendaStartHourOptionsForEnd,
	describeAgendaSetting,
	formatAgendaHourOption,
	isAgendaHourRangeValid,
	withCurrentNumberOption,
} from '@/lib/settings/agendaSettingsHelpers';
import { APP_SETTINGS_BOOTSTRAP } from '@/lib/settings/appSettingsDefaults';
import type {
	AgendaSetting,
	AgreementsSetting,
	BrandingSetting,
	SchoolYearSetting,
	TipsSetting,
	TrialLessonsSetting,
	VatSetting,
} from '@/lib/settings/appSettingsTypes';

function isSchoolYearLessonWeeksValid(lessonWeeks: number): boolean {
	return Number.isInteger(lessonWeeks) && lessonWeeks >= 1 && lessonWeeks <= 52;
}

function parseLessonWeeksInput(raw: string): number {
	return raw === '' ? Number.NaN : Number(raw);
}

function SchoolYearLessonWeeksField(props: {
	canEdit: boolean;
	lessonWeeks: number;
	valid: boolean;
	onChange: (lessonWeeks: number) => void;
}) {
	return (
		<div className="space-y-2">
			<Label htmlFor="school-year-lesson-weeks">Aantal lesweken</Label>
			<Input
				id="school-year-lesson-weeks"
				type="number"
				min={1}
				max={52}
				disabled={!props.canEdit}
				value={Number.isFinite(props.lessonWeeks) ? props.lessonWeeks : ''}
				aria-invalid={!props.valid}
				aria-describedby={props.valid ? undefined : 'school-year-lesson-weeks-error'}
				onChange={(e) => props.onChange(parseLessonWeeksInput(e.target.value))}
			/>
			{props.valid ? null : (
				<p id="school-year-lesson-weeks-error" className="text-xs text-destructive">
					Voer een heel getal tussen 1 en 52 in.
				</p>
			)}
		</div>
	);
}

function shouldShowLessonWeeksMismatch(
	noLessonPeriods: NoLessonPeriodDateRange[] | null,
	lessonWeeksValid: boolean,
	remainingLessonWeeks: number,
	lessonWeeks: number,
): boolean {
	if (noLessonPeriods === null || !lessonWeeksValid) return false;
	return remainingLessonWeeks !== lessonWeeks;
}

function SchoolYearMismatchAlert(props: { remainingLessonWeeks: number; lessonWeeks: number }) {
	return (
		<Alert variant="warning" className="mt-3">
			<div className="flex gap-2.5">
				<LuTriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
				<div className="space-y-1">
					<p className="font-medium">Lesweken komen niet overeen</p>
					<p className="text-sm">
						Het berekende aantal ({props.remainingLessonWeeks}) wijkt af van de instelling (
						{props.lessonWeeks}). Controleer de lesvrije periodes (hele weken) of pas het aantal lesweken
						aan.
					</p>
				</div>
			</div>
		</Alert>
	);
}

function useNoLessonPeriodRanges(): NoLessonPeriodDateRange[] | null {
	const [noLessonPeriods, setNoLessonPeriods] = useState<NoLessonPeriodDateRange[] | null>(null);
	useEffect(() => {
		let cancelled = false;
		void (async () => {
			const { data, error } = await supabase.from('no_lesson_periods').select('start_date, end_date');
			if (cancelled) return;
			setNoLessonPeriods(error || !data ? null : data);
		})();
		return () => {
			cancelled = true;
		};
	}, []);
	return noLessonPeriods;
}

function SchoolYearSummaryPanel(props: {
	overview: ReturnType<typeof schoolYearOverview>;
	lessonWeeks: number;
	lessonWeeksValid: boolean;
	showMismatch: boolean;
}) {
	return (
		<div className="rounded-md border border-border bg-muted/30 p-3">
			<p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Samenvatting</p>
			<DetailFields columns={1} className="gap-y-3 sm:grid-cols-2">
				<DetailField label="Start">{props.overview.startLabel}</DetailField>
				<DetailField label="Einde">{props.overview.endLabel}</DetailField>
				<DetailField label="Lesweken (instelling)">
					{props.lessonWeeksValid ? props.lessonWeeks : '—'}
				</DetailField>
				<DetailField label="Lesweken na aftrek lesvrij">{props.overview.remainingLessonWeeks}</DetailField>
				<DetailField label="Betaalmomenten" className="sm:col-span-2">
					{props.overview.nonBillingMonthsLabel
						? `${props.overview.billingMonths} (${props.overview.nonBillingMonthsLabel} niet gefactureerd)`
						: props.overview.billingMonths}
				</DetailField>
			</DetailFields>
			{props.showMismatch ? (
				<SchoolYearMismatchAlert
					remainingLessonWeeks={props.overview.remainingLessonWeeks}
					lessonWeeks={props.lessonWeeks}
				/>
			) : null}
		</div>
	);
}

function SchoolYearSaveConfirmDialog(props: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onConfirm: () => Promise<void>;
}) {
	const [saving, setSaving] = useState(false);
	return (
		<AlertDialog open={props.open} onOpenChange={props.onOpenChange}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogMedia>
						<LuTriangleAlert className="h-5 w-5 text-amber-500" />
					</AlertDialogMedia>
					<AlertDialogTitle>Schooljaar wijzigen?</AlertDialogTitle>
					<AlertDialogDescription>
						Aanpassingen aan startmaand, eindmaand of aantal lesweken hebben directe invloed op nieuwe
						lesovereenkomsten en betalingen. Weet je zeker dat je wilt opslaan?
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel asChild>
						<Button variant="outline" disabled={saving}>
							Annuleren
						</Button>
					</AlertDialogCancel>
					<SubmitButton
						loading={saving}
						loadingLabel="Opslaan..."
						onClick={async () => {
							setSaving(true);
							try {
								await props.onConfirm();
								props.onOpenChange(false);
							} finally {
								setSaving(false);
							}
						}}
					>
						Opslaan
					</SubmitButton>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}

interface SaveProps<T> {
	canEdit: boolean;
	initial: T;
	saving: boolean;
	onSave: (value: T) => Promise<void>;
}

function settingsValuesEqual<T>(left: T, right: T): boolean {
	return JSON.stringify(left) === JSON.stringify(right);
}

function useSyncedSettingsForm<T>(initial: T): [T, Dispatch<SetStateAction<T>>] {
	const [form, setForm] = useState(initial);
	useEffect(() => setForm(initial), [initial]);
	return [form, setForm];
}

function SettingsFormCard({
	title,
	description,
	children,
}: {
	title: string;
	description?: string;
	children: ReactNode;
}) {
	return (
		<Card>
			<CardHeader>
				<CardTitle>{title}</CardTitle>
				{description ? <CardDescription>{description}</CardDescription> : null}
			</CardHeader>
			<CardContent className="space-y-4">{children}</CardContent>
		</Card>
	);
}

type SettingsFormActionsProps = {
	canEdit: boolean;
	saving: boolean;
	saveDisabled?: boolean;
	resetDisabled?: boolean;
	onSave: () => void;
	onReset: () => void;
};

function SettingsFormEditableActions({
	saving,
	saveDisabled = false,
	resetDisabled = false,
	onSave,
	onReset,
}: Omit<SettingsFormActionsProps, 'canEdit'>) {
	return (
		<div className="flex flex-wrap gap-2">
			<Button type="button" variant="outline" onClick={onReset} disabled={saving || resetDisabled}>
				Herstellen
			</Button>
			<Button type="button" onClick={onSave} disabled={saving || saveDisabled}>
				{saving && <LuLoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
				Opslaan
			</Button>
		</div>
	);
}

function SettingsFormActions({ canEdit, ...editable }: SettingsFormActionsProps) {
	if (!canEdit) {
		return <p className="text-sm text-muted-foreground">Alleen een sitebeheerder kan instellingen wijzigen.</p>;
	}
	return <SettingsFormEditableActions {...editable} />;
}

function NumberSelect({
	label,
	value,
	disabled,
	options,
	formatOption,
	onChange,
}: {
	label: string;
	value: number;
	disabled: boolean;
	options: readonly number[];
	formatOption: (value: number) => string;
	onChange: (value: number) => void;
}) {
	return (
		<div className="space-y-2">
			<Label>{label}</Label>
			<Select disabled={disabled} value={String(value)} onValueChange={(next) => onChange(Number(next))}>
				<SelectTrigger>
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					{options.map((option) => (
						<SelectItem key={option} value={String(option)}>
							{formatOption(option)}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		</div>
	);
}

function MonthSelect({
	label,
	value,
	disabled,
	onChange,
}: {
	label: string;
	value: number;
	disabled: boolean;
	onChange: (month: number) => void;
}) {
	return (
		<NumberSelect
			label={label}
			value={value}
			disabled={disabled}
			options={MONTH_LABELS_NL.map((_, index) => index + 1)}
			formatOption={(month) => MONTH_LABELS_NL[month - 1]}
			onChange={onChange}
		/>
	);
}

export function SchoolYearSettingsForm({ canEdit, initial, saving, onSave }: SaveProps<SchoolYearSetting>) {
	const [form, setForm] = useSyncedSettingsForm(initial);
	const [confirmOpen, setConfirmOpen] = useState(false);
	const noLessonPeriods = useNoLessonPeriodRanges();
	const overview = schoolYearOverview(form, undefined, noLessonPeriods ?? []);
	const lessonWeeksValid = isSchoolYearLessonWeeksValid(form.lesson_weeks);
	const showMismatch = shouldShowLessonWeeksMismatch(
		noLessonPeriods,
		lessonWeeksValid,
		overview.remainingLessonWeeks,
		form.lesson_weeks,
	);

	return (
		<>
			<SettingsFormCard title="Schooljaar">
				<div className="grid gap-4 sm:grid-cols-3">
					<MonthSelect
						label="Startmaand"
						value={form.start_month}
						disabled={!canEdit}
						onChange={(start_month) => setForm((f) => ({ ...f, start_month }))}
					/>
					<MonthSelect
						label="Eindmaand"
						value={form.end_month}
						disabled={!canEdit}
						onChange={(end_month) => setForm((f) => ({ ...f, end_month }))}
					/>
					<SchoolYearLessonWeeksField
						canEdit={canEdit}
						lessonWeeks={form.lesson_weeks}
						valid={lessonWeeksValid}
						onChange={(lesson_weeks) => setForm((f) => ({ ...f, lesson_weeks }))}
					/>
				</div>
				<SchoolYearSummaryPanel
					overview={overview}
					lessonWeeks={form.lesson_weeks}
					lessonWeeksValid={lessonWeeksValid}
					showMismatch={showMismatch}
				/>
				<SettingsFormActions
					canEdit={canEdit}
					saving={saving}
					saveDisabled={!lessonWeeksValid || settingsValuesEqual(form, initial)}
					resetDisabled={settingsValuesEqual(form, APP_SETTINGS_BOOTSTRAP.school_year)}
					onReset={() => setForm({ ...APP_SETTINGS_BOOTSTRAP.school_year })}
					onSave={() => setConfirmOpen(true)}
				/>
			</SettingsFormCard>
			<SchoolYearSaveConfirmDialog
				open={confirmOpen}
				onOpenChange={setConfirmOpen}
				onConfirm={() => onSave(form)}
			/>
		</>
	);
}

export function AgendaSettingsForm({ canEdit, initial, saving, onSave }: SaveProps<AgendaSetting>) {
	const [form, setForm] = useSyncedSettingsForm(initial);

	const hourRangeValid = isAgendaHourRangeValid(form.start_hour, form.end_hour);

	return (
		<SettingsFormCard title="Agenda">
			<div className="grid gap-4 sm:grid-cols-3">
				<NumberSelect
					label="Startuur"
					value={form.start_hour}
					disabled={!canEdit}
					options={withCurrentNumberOption(agendaStartHourOptionsForEnd(form.end_hour), form.start_hour)}
					formatOption={formatAgendaHourOption}
					onChange={(start_hour) => setForm((f) => ({ ...f, start_hour }))}
				/>
				<NumberSelect
					label="Einduur"
					value={form.end_hour}
					disabled={!canEdit}
					options={withCurrentNumberOption(agendaEndHourOptionsForStart(form.start_hour), form.end_hour)}
					formatOption={formatAgendaHourOption}
					onChange={(end_hour) => setForm((f) => ({ ...f, end_hour }))}
				/>
				<NumberSelect
					label="Blokduur"
					value={form.slot_minutes}
					disabled={!canEdit}
					options={withCurrentNumberOption(AGENDA_SLOT_MINUTE_OPTIONS, form.slot_minutes)}
					formatOption={(minutes) => `${minutes} minuten`}
					onChange={(slot_minutes) => setForm((f) => ({ ...f, slot_minutes }))}
				/>
			</div>
			{hourRangeValid ? (
				<p className="text-sm text-muted-foreground">{describeAgendaSetting(form)}</p>
			) : (
				<p className="text-sm text-destructive">Startuur moet vóór het einduur liggen.</p>
			)}
			<SettingsFormActions
				canEdit={canEdit}
				saving={saving}
				saveDisabled={!hourRangeValid}
				resetDisabled={settingsValuesEqual(form, APP_SETTINGS_BOOTSTRAP.agenda)}
				onReset={() => setForm({ ...APP_SETTINGS_BOOTSTRAP.agenda })}
				onSave={() => void onSave(form)}
			/>
		</SettingsFormCard>
	);
}

export function VatSettingsForm({ canEdit, initial, saving, onSave }: SaveProps<VatSetting>) {
	const [form, setForm] = useSyncedSettingsForm(initial);

	return (
		<SettingsFormCard title="Tarieven">
			<div className="grid gap-4 sm:grid-cols-2">
				<div className="space-y-2">
					<Label>Leeftijdsgrens voor jongeren tarief</Label>
					<Input
						type="number"
						min={1}
						max={100}
						disabled={!canEdit}
						value={form.age_threshold_years}
						onChange={(e) => setForm((f) => ({ ...f, age_threshold_years: Number(e.target.value) }))}
					/>
				</div>
				<div className="space-y-2">
					<Label>Standaard BTW-percentage</Label>
					<Input
						type="number"
						min={0}
						max={100}
						disabled={!canEdit}
						value={form.standard_rate_percent}
						onChange={(e) => setForm((f) => ({ ...f, standard_rate_percent: Number(e.target.value) }))}
					/>
				</div>
			</div>
			<SettingsFormActions
				canEdit={canEdit}
				saving={saving}
				resetDisabled={settingsValuesEqual(form, APP_SETTINGS_BOOTSTRAP.vat)}
				onReset={() => setForm({ ...APP_SETTINGS_BOOTSTRAP.vat })}
				onSave={() => void onSave(form)}
			/>
		</SettingsFormCard>
	);
}

export function BrandingSettingsForm({ canEdit, initial, saving, onSave }: SaveProps<BrandingSetting>) {
	const [form, setForm] = useSyncedSettingsForm(initial);

	return (
		<SettingsFormCard title="Huisstijl" description="Primaire merkkleur voor UI, PDF en e-mail.">
			<div className="space-y-2">
				<Label>Primaire kleur</Label>
				<ColorPicker
					value={form.primary_hex}
					disabled={!canEdit}
					onChange={(hex) => setForm({ primary_hex: hex.toLowerCase() })}
				/>
			</div>
			<SettingsFormActions
				canEdit={canEdit}
				saving={saving}
				resetDisabled={settingsValuesEqual(form, APP_SETTINGS_BOOTSTRAP.branding)}
				onReset={() => setForm({ ...APP_SETTINGS_BOOTSTRAP.branding })}
				onSave={() => void onSave(form)}
			/>
		</SettingsFormCard>
	);
}

export function TrialLessonsSettingsForm({ canEdit, initial, saving, onSave }: SaveProps<TrialLessonsSetting>) {
	const [form, setForm] = useSyncedSettingsForm(initial);

	return (
		<SettingsFormCard
			title="Proeflessen"
			description="Standaard planhorizon en lesduur bij het inplannen van een proefles."
		>
			<div className="grid gap-4 sm:grid-cols-2">
				<div className="space-y-2">
					<Label>Horizon (dagen)</Label>
					<Input
						type="number"
						min={1}
						max={365}
						disabled={!canEdit}
						value={form.horizon_days}
						onChange={(e) => setForm((f) => ({ ...f, horizon_days: Number(e.target.value) }))}
					/>
				</div>
				<div className="space-y-2">
					<Label>Standaard duur (minuten)</Label>
					<Input
						type="number"
						min={5}
						max={240}
						disabled={!canEdit}
						value={form.default_duration_minutes}
						onChange={(e) => setForm((f) => ({ ...f, default_duration_minutes: Number(e.target.value) }))}
					/>
				</div>
			</div>
			<SettingsFormActions
				canEdit={canEdit}
				saving={saving}
				resetDisabled={settingsValuesEqual(form, APP_SETTINGS_BOOTSTRAP.trial_lessons)}
				onReset={() => setForm({ ...APP_SETTINGS_BOOTSTRAP.trial_lessons })}
				onSave={() => void onSave(form)}
			/>
		</SettingsFormCard>
	);
}

export function AgreementsSettingsForm({ canEdit, initial, saving, onSave }: SaveProps<AgreementsSetting>) {
	const [form, setForm] = useSyncedSettingsForm(initial);

	return (
		<SettingsFormCard
			title="Overeenkomsten"
			description="Standaard startdatum-offset, minimale verbintenis en opzegtermijn. Nieuwe overeenkomsten zijn doorlopend; een gezet einde mag niet vóór de verbintenis. Betaling verloopt via Stripe."
		>
			<div className="grid gap-4 sm:grid-cols-2">
				<div className="space-y-2">
					<Label>Start over (dagen)</Label>
					<Input
						type="number"
						min={0}
						max={365}
						disabled={!canEdit}
						value={form.default_start_offset_days}
						onChange={(e) => setForm((f) => ({ ...f, default_start_offset_days: Number(e.target.value) }))}
					/>
				</div>
				<div className="space-y-2">
					<Label>Minimale verbintenis (maanden)</Label>
					<Input
						type="number"
						min={1}
						max={24}
						disabled={!canEdit}
						value={form.min_commitment_months}
						onChange={(e) => setForm((f) => ({ ...f, min_commitment_months: Number(e.target.value) }))}
					/>
				</div>
				<div className="space-y-2">
					<Label>Opzegtermijn (dagen)</Label>
					<Input
						type="number"
						min={0}
						max={365}
						disabled={!canEdit}
						value={form.cancellation_notice_days}
						onChange={(e) => setForm((f) => ({ ...f, cancellation_notice_days: Number(e.target.value) }))}
					/>
				</div>
			</div>
			<SettingsFormActions
				canEdit={canEdit}
				saving={saving}
				resetDisabled={settingsValuesEqual(form, APP_SETTINGS_BOOTSTRAP.agreements)}
				onReset={() => setForm({ ...APP_SETTINGS_BOOTSTRAP.agreements })}
				onSave={() => void onSave(form)}
			/>
		</SettingsFormCard>
	);
}

export function TipsSettingsForm({ canEdit, initial, saving, onSave }: SaveProps<TipsSetting>) {
	const [form, setForm] = useSyncedSettingsForm(initial);

	return (
		<SettingsFormCard
			title={NAV_LABELS.tips}
			description="Of tips actief zijn voor alle gebruikers, en de minimale wachttijd tussen automatische tips."
		>
			<div className="max-w-xs space-y-2">
				<Label>Status</Label>
				<Select
					disabled={!canEdit}
					value={form.enabled ? 'on' : 'off'}
					onValueChange={(value) => setForm((f) => ({ ...f, enabled: value === 'on' }))}
				>
					<SelectTrigger>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value="on">Aan</SelectItem>
						<SelectItem value="off">Uit</SelectItem>
					</SelectContent>
				</Select>
			</div>
			<div className="max-w-xs space-y-2">
				<Label>Minimale wachttijd (minuten)</Label>
				<Input
					type="number"
					min={0}
					max={24 * 60}
					disabled={!canEdit || !form.enabled}
					value={form.auto_interval_minutes}
					onChange={(e) => setForm((f) => ({ ...f, auto_interval_minutes: Number(e.target.value) }))}
				/>
			</div>
			<SettingsFormActions
				canEdit={canEdit}
				saving={saving}
				resetDisabled={settingsValuesEqual(form, APP_SETTINGS_BOOTSTRAP.tips)}
				onReset={() => setForm({ ...APP_SETTINGS_BOOTSTRAP.tips })}
				onSave={() => void onSave(form)}
			/>
		</SettingsFormCard>
	);
}

export async function persistAppSettingSave(
	save: () => Promise<string | null>,
	successMessage: string,
): Promise<boolean> {
	const error = await save();
	if (error) {
		toast.error(error);
		return false;
	}
	toast.success(successMessage);
	return true;
}
