import { describe, expect, it } from 'bun:test';
import { validateApproveBody } from '../../../supabase/functions/approve-signup-request/validation';

const REQUEST_ID = '11111111-1111-1111-1111-111111111111';

async function readError(response: Response): Promise<string> {
	const body = (await response.json()) as { error: string };
	return body.error;
}

describe('validateApproveBody', () => {
	it('returns null for a valid approve body', () => {
		expect(validateApproveBody({ request_id: REQUEST_ID })).toBeNull();
	});

	it('rejects an invalid request id', async () => {
		expect(await readError(validateApproveBody({ request_id: 'bad' }) as Response)).toBe('Ongeldig request id');
	});
});
