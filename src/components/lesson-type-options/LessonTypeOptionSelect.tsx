import { resolveLessonOptionPriceEuros } from '@/lib/billing/ageTariff';
import { formatLessonOptionSummary } from '@/lib/frequencies';
import type { LessonFrequency } from '@/types/lesson-agreements';

export interface OptionSnapshot {
	duration_minutes: number;
	frequency: LessonFrequency;
	price_per_lesson: number;
}

export type LessonTypeOptionSelectRow = {
	id: string;
	duration_minutes: number;
	frequency: LessonFrequency;
	price_per_lesson_youth_cents: number | null;
	price_per_lesson_adult_cents: number | null;
};

interface Props {
	options: LessonTypeOptionSelectRow[];
	value: OptionSnapshot | null;
	onChange: (snap: OptionSnapshot | null) => void;
	/** Student DOB (YYYY-MM-DD); null/undefined → adult tariff. */
	dateOfBirth: string | null | undefined;
	/** Agreement reference date for tariff (usually start_date). */
	onDate: string;
	placeholder?: string;
	id?: string;
}

function findOptionId(options: LessonTypeOptionSelectRow[], snap: OptionSnapshot | null): string {
	if (!snap) return '';
	return (
		options.find((o) => o.duration_minutes === snap.duration_minutes && o.frequency === snap.frequency)?.id ?? ''
	);
}

function resolveOptionSnapshot(
	option: LessonTypeOptionSelectRow,
	dateOfBirth: string | null | undefined,
	onDate: string,
): OptionSnapshot | null {
	const price_per_lesson = resolveLessonOptionPriceEuros({
		option,
		dateOfBirth,
		onDate,
	});
	if (price_per_lesson == null) return null;
	return {
		duration_minutes: option.duration_minutes,
		frequency: option.frequency,
		price_per_lesson,
	};
}

export function LessonTypeOptionSelect({
	options,
	value,
	onChange,
	dateOfBirth,
	onDate,
	placeholder = 'Selecteer optie...',
	id,
}: Props) {
	return (
		<select
			id={id}
			className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
			value={findOptionId(options, value)}
			onChange={(e) => {
				const next = e.target.value;
				if (!next) {
					onChange(null);
					return;
				}
				const opt = options.find((o) => o.id === next);
				if (!opt) return;
				onChange(resolveOptionSnapshot(opt, dateOfBirth, onDate));
			}}
		>
			<option value="">{placeholder}</option>
			{options.map((opt) => {
				const priced = resolveOptionSnapshot(opt, dateOfBirth, onDate);
				return (
					<option key={opt.id} value={opt.id} disabled={!priced}>
						{priced ? formatLessonOptionSummary(priced) : `${opt.duration_minutes} min · geen tariefprijs`}
					</option>
				);
			})}
		</select>
	);
}
