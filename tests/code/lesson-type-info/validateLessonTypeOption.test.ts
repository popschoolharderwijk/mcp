import { describe, expect, it } from 'bun:test';
import { getOptionModalValidationError } from '../../../src/pages/lesson-form-info/useLessonFormOptionModal';

const validOptionForm = {
	duration_minutes: '45',
	frequency: 'weekly' as const,
	price_youth: '20.00',
	price_adult: '25.00',
};

describe('getOptionModalValidationError', () => {
	it('returns null for valid option modal values', () => {
		expect(getOptionModalValidationError(validOptionForm)).toBe(null);
	});

	it('returns an error for invalid duration', () => {
		expect(
			getOptionModalValidationError({
				...validOptionForm,
				duration_minutes: '0',
			}),
		).toBe('Duur moet een positief getal zijn');
	});

	it('returns an error for invalid youth price', () => {
		expect(
			getOptionModalValidationError({
				...validOptionForm,
				price_youth: 'abc',
			}),
		).toBe('Prijs jongeren moet een positief getal zijn');
	});

	it('returns an error for invalid adult price', () => {
		expect(
			getOptionModalValidationError({
				...validOptionForm,
				price_adult: '-1',
			}),
		).toBe('Prijs volwassenen moet een positief getal zijn');
	});
});
