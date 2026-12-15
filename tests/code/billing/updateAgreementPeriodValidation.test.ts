import { describe, expect, it } from 'bun:test';
import { validateUpdateAgreementPeriodBody } from '../../../supabase/functions/update-agreement-period/validation';

const AGREEMENT_ID = '11111111-1111-1111-1111-111111111111';

async function readError(response: Response): Promise<string> {
	const body = (await response.json()) as { error: string };
	return body.error;
}

describe('validateUpdateAgreementPeriodBody', () => {
	it('returns null for a valid period update body', () => {
		expect(
			validateUpdateAgreementPeriodBody({
				lesson_agreement_id: AGREEMENT_ID,
				start_date: '2026-10-24',
				end_date: '2027-06-08',
			}),
		).toBeNull();
	});

	it('allows a null end_date for open-ended agreements', () => {
		expect(
			validateUpdateAgreementPeriodBody({
				lesson_agreement_id: AGREEMENT_ID,
				start_date: '2026-10-24',
				end_date: null,
			}),
		).toBeNull();
	});

	it('rejects missing fields, invalid uuid, and invalid dates', async () => {
		expect(await readError(validateUpdateAgreementPeriodBody({}) as Response)).toBe(
			'lesson_agreement_id is verplicht',
		);
		expect(
			await readError(
				validateUpdateAgreementPeriodBody({
					lesson_agreement_id: 'bad',
					start_date: '2026-10-24',
					end_date: '2027-06-08',
				}) as Response,
			),
		).toBe('Ongeldig lesson_agreement_id');
		expect(
			await readError(
				validateUpdateAgreementPeriodBody({
					lesson_agreement_id: AGREEMENT_ID,
					start_date: 'abc',
					end_date: '2027-06-08',
				}) as Response,
			),
		).toBe('Ongeldige start_date');
		expect(
			await readError(
				validateUpdateAgreementPeriodBody({
					lesson_agreement_id: AGREEMENT_ID,
					start_date: '2026-10-24',
					end_date: '2027-13-40',
				}) as Response,
			),
		).toBe('Ongeldige end_date');
	});
});
