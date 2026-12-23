import { pickAgeTariff, pickPriceCents } from '@/lib/billing/ageTariff';
import type { WizardLessonTypeInfo } from '@/types/lesson-agreements';

interface ConfirmLessonTypeRowValues {
	lessonTypeName: string | null | undefined;
	lessonFormName: string | null | undefined;
	frequency: WizardLessonTypeInfo['frequency'] | undefined;
	durationMinutes: number | null | undefined;
	pricePerLesson: number | null | undefined;
	priceYouthCents: number | null | undefined;
	priceAdultCents: number | null | undefined;
}

export function mapConfirmSelectedLessonTypeValues(
	lessonType: WizardLessonTypeInfo | undefined,
	tariff?: {
		dateOfBirth: string | null | undefined;
		onDate: string;
		ageThresholdYears?: number;
	},
	lessonFormName?: string | null,
): ConfirmLessonTypeRowValues {
	const ageTariff = tariff ? pickAgeTariff(tariff.dateOfBirth, tariff.onDate, tariff.ageThresholdYears) : 'adult';
	const cents = lessonType ? pickPriceCents(lessonType, ageTariff) : null;
	return {
		lessonTypeName: lessonType?.name,
		lessonFormName,
		frequency: lessonType?.frequency,
		durationMinutes: lessonType?.duration_minutes,
		pricePerLesson: cents == null ? undefined : cents / 100,
		priceYouthCents: lessonType?.price_youth_cents,
		priceAdultCents: lessonType?.price_adult_cents,
	};
}
