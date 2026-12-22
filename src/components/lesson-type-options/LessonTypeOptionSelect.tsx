import {
	buildLessonOptionPriceSnapshot,
	type LessonOptionPriceSnapshot,
	type TariffPricedOption,
} from '@/lib/billing/ageTariff';
import { formatLessonOptionSummary } from '@/lib/frequencies';

export type OptionSnapshot = LessonOptionPriceSnapshot;

type LessonTypeOptionSelectRow = TariffPricedOption & { id: string };

interface Props {
	options: LessonTypeOptionSelectRow[];
	value: OptionSnapshot | null;
	onChange: (snap: OptionSnapshot | null) => void;
	/** Student DOB (YYYY-MM-DD); null/undefined → adult tariff. */
	dateOfBirth: string | null | undefined;
	/** Agreement reference date for tariff (usually start_date). */
	onDate: string;
	/** From app_settings.vat.age_threshold_years when available. */
	ageThresholdYears?: number;
	placeholder?: string;
	id?: string;
}

function findOptionId(options: LessonTypeOptionSelectRow[], snap: OptionSnapshot | null): string {
	if (!snap) return '';
	const byId = optionIdIfPresent(options, snap.id);
	if (byId) return byId;
	return optionIdByDurationFrequency(options, snap);
}

function optionIdIfPresent(options: LessonTypeOptionSelectRow[], id: string | undefined): string {
	if (!id) return '';
	if (!options.some((option) => option.id === id)) return '';
	return id;
}

function optionIdByDurationFrequency(options: LessonTypeOptionSelectRow[], snap: OptionSnapshot): string {
	return (
		options.find(
			(option) => option.duration_minutes === snap.duration_minutes && option.frequency === snap.frequency,
		)?.id ?? ''
	);
}

export function LessonTypeOptionSelect({
	options,
	value,
	onChange,
	dateOfBirth,
	onDate,
	ageThresholdYears,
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
				onChange(buildLessonOptionPriceSnapshot(opt, dateOfBirth, onDate, ageThresholdYears));
			}}
		>
			<option value="">{placeholder}</option>
			{options.map((opt) => {
				const priced = buildLessonOptionPriceSnapshot(opt, dateOfBirth, onDate, ageThresholdYears);
				return (
					<option key={opt.id} value={opt.id} disabled={!priced}>
						{priced ? formatLessonOptionSummary(priced) : `${opt.duration_minutes} min · geen tariefprijs`}
					</option>
				);
			})}
		</select>
	);
}
