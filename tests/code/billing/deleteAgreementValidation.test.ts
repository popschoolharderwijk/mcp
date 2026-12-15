import { describe, expect, it } from 'bun:test';
import { validateDeleteAgreementBody } from '../../../supabase/functions/delete-agreement/validation';

const AGREEMENT_ID = '11111111-1111-1111-1111-111111111111';

async function readError(response: Response): Promise<string> {
	const body = (await response.json()) as { error: string };
	return body.error;
}

describe('validateDeleteAgreementBody', () => {
	it('returns null for a valid delete body', () => {
		expect(validateDeleteAgreementBody({ lesson_agreement_id: AGREEMENT_ID })).toBeNull();
	});

	it('rejects missing and invalid agreement ids', async () => {
		expect(await readError(validateDeleteAgreementBody({}) as Response)).toBe('lesson_agreement_id is verplicht');
		expect(await readError(validateDeleteAgreementBody({ lesson_agreement_id: 'bad' }) as Response)).toBe(
			'Ongeldig lesson_agreement_id',
		);
	});

	it('rejects null and primitive JSON bodies without throwing', async () => {
		expect(await readError(validateDeleteAgreementBody(null) as Response)).toBe('lesson_agreement_id is verplicht');
		expect(await readError(validateDeleteAgreementBody('x') as Response)).toBe('lesson_agreement_id is verplicht');
	});
});
