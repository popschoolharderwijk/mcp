const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Age in years on `onDate`, matching `private.age_years_on`. */
function ageYearsOn(dateOfBirth: string, onDate: string): number | null {
	const dob = Date.parse(`${dateOfBirth}T00:00:00Z`);
	const on = Date.parse(`${onDate}T00:00:00Z`);
	if (!Number.isFinite(dob) || !Number.isFinite(on) || on < dob) return null;
	return (on - dob) / MS_PER_DAY / 365.25;
}

/** min inclusive; integer max covers the full year; fractional max is exact. */
function ageInAudienceRange(age: number | null, minAge: number | null, maxAge: number | null): boolean {
	if (age == null) return false;
	if (minAge != null && age < minAge) return false;
	if (maxAge == null) return true;
	if (maxAge === Math.trunc(maxAge)) return age < maxAge + 1;
	return age <= maxAge;
}

/** True when date of birth fits the offering or class audience on `onDate`. */
export function dateOfBirthMatchesAudience(
	dateOfBirth: string,
	minAge: number | null,
	maxAge: number | null,
	onDate: string,
): boolean {
	return ageInAudienceRange(ageYearsOn(dateOfBirth, onDate), minAge, maxAge);
}

function formatAudienceAgeBound(age: number): string {
	return Number.isInteger(age) ? String(age) : String(age).replace('.', ',');
}

/** Dutch audience label, or null when the range is unbounded. */
export function formatAudienceAgeRange(minAge: number | null, maxAge: number | null): string | null {
	if (minAge == null && maxAge == null) return null;
	if (minAge != null && maxAge != null) {
		return `${formatAudienceAgeBound(minAge)}–${formatAudienceAgeBound(maxAge)} jaar`;
	}
	if (minAge != null) return `${formatAudienceAgeBound(minAge)}+ jaar`;
	return `tot ${formatAudienceAgeBound(maxAge as number)} jaar`;
}
