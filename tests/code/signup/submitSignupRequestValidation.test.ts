import { describe, expect, it } from 'bun:test';
import { buildInsertPayload } from '../../../supabase/functions/submit-signup-request/lessonValidation';
import type { SignupRequest } from '../../../supabase/functions/submit-signup-request/types';
import { validateBasicFields } from '../../../supabase/functions/submit-signup-request/validation';

const LESSON_TYPE_ID = '11111111-1111-1111-1111-111111111111';
const OFFERING_ID = '22222222-2222-2222-2222-222222222222';
const LESSON_OPTION_ID = '33333333-3333-3333-3333-333333333333';
const CLASS_ID = '44444444-4444-4444-4444-444444444444';

async function readError(response: Response): Promise<string> {
	const body = (await response.json()) as { error: string };
	return body.error;
}

const baseBody = {
	lesson_type_id: LESSON_TYPE_ID,
	lesson_form_id: OFFERING_ID,
	first_name: 'Anna',
	last_name: 'Bakker',
	email: 'anna@example.com',
	date_of_birth: '2010-05-01',
};

describe('validateBasicFields', () => {
	it('returns null for valid basic fields', () => {
		expect(validateBasicFields(baseBody)).toBeNull();
	});

	it('rejects an invalid lesson type id', async () => {
		const response = validateBasicFields({ ...baseBody, lesson_type_id: 'bad' });
		expect(response?.status).toBe(400);
		expect(await readError(response as Response)).toBe('Ongeldig lestype');
	});

	it('rejects an invalid offering id', async () => {
		const response = validateBasicFields({ ...baseBody, lesson_form_id: 'bad' });
		expect(response?.status).toBe(400);
		expect(await readError(response as Response)).toBe('Ongeldige lesvorm');
	});

	it('rejects missing names and invalid email', async () => {
		const nameResponse = validateBasicFields({ ...baseBody, first_name: ' ' });
		expect(await readError(nameResponse as Response)).toBe('Naam is verplicht');

		const emailResponse = validateBasicFields({ ...baseBody, email: 'not-an-email' });
		expect(await readError(emailResponse as Response)).toBe('Ongeldig e-mailadres');
	});

	it('rejects missing date of birth', async () => {
		const response = validateBasicFields({ ...baseBody, date_of_birth: ' ' });
		expect(response?.status).toBe(400);
		expect(await readError(response as Response)).toBe('Geboortedatum is verplicht');
	});

	it('rejects malformed or future date of birth', async () => {
		const dutchFormat = validateBasicFields({ ...baseBody, date_of_birth: '01-05-2010' });
		expect(dutchFormat?.status).toBe(400);
		expect(await readError(dutchFormat as Response)).toBe('Ongeldige geboortedatum');

		const nonsense = validateBasicFields({ ...baseBody, date_of_birth: 'not-a-date' });
		expect(await readError(nonsense as Response)).toBe('Ongeldige geboortedatum');

		const impossible = validateBasicFields({ ...baseBody, date_of_birth: '2010-13-40' });
		expect(await readError(impossible as Response)).toBe('Ongeldige geboortedatum');

		const future = validateBasicFields({ ...baseBody, date_of_birth: '2099-01-01' });
		expect(await readError(future as Response)).toBe('Ongeldige geboortedatum');
	});
});

describe('buildInsertPayload', () => {
	it('normalizes signup request fields for insert', () => {
		const payload = buildInsertPayload(
			{
				...baseBody,
				lesson_form_option_id: LESSON_OPTION_ID,
				scheduled_class_id: CLASS_ID,
				email: 'Anna@Example.com ',
				phone_number: ' 0612345678 ',
				parent_email: 'Ouder@Example.com ',
				notes: '  Voorkeur maandag  ',
				date_of_birth: '2010-05-01',
			} as SignupRequest,
			{ lessonFormOptionId: LESSON_OPTION_ID, scheduledClassId: CLASS_ID },
		);
		expect(payload).toEqual({
			lesson_type_id: LESSON_TYPE_ID,
			lesson_form_id: OFFERING_ID,
			lesson_form_option_id: LESSON_OPTION_ID,
			scheduled_class_id: CLASS_ID,
			first_name: 'Anna',
			last_name: 'Bakker',
			email: 'anna@example.com',
			phone_number: '0612345678',
			date_of_birth: '2010-05-01',
			parent_name: null,
			parent_email: 'ouder@example.com',
			parent_phone_number: null,
			notes: 'Voorkeur maandag',
			status: 'awaiting_confirmation',
			signup_source: 'public_form',
			confirmation_token_hash: null,
			confirmation_expires_at: null,
		});
	});

	it('stores confirmation token fields for double opt-in', () => {
		const payload = buildInsertPayload(
			baseBody as SignupRequest,
			{
				lessonFormOptionId: null,
				scheduledClassId: null,
			},
			{
				tokenHash: 'abc',
				expiresAt: '2026-01-02T00:00:00.000Z',
			},
		);
		expect(payload.status).toBe('awaiting_confirmation');
		expect(payload.confirmation_token_hash).toBe('abc');
		expect(payload.confirmation_expires_at).toBe('2026-01-02T00:00:00.000Z');
	});
});
