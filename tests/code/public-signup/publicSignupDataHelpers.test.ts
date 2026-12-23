import { describe, expect, it } from 'bun:test';
import { fetchPublicSignupJoinableClasses } from '../../../src/lib/public-signup/publicSignupDataHelpers';

const joinableRow = {
	id: 'cls-1',
	teacher_name: 'Tom Jansen',
	day_of_week: 1,
	start_time: '16:00',
	duration_minutes: 45,
	frequency: 'weekly' as const,
	price_youth_cents: 2018,
	price_adult_cents: 2442,
	min_age: 8,
	max_age: 12,
	seats_left: 3,
	start_date: '2026-09-01',
};

describe('fetchPublicSignupJoinableClasses', () => {
	it('returns an empty array when the RPC fails', async () => {
		const outcome = await fetchPublicSignupJoinableClasses(
			{
				rpc: async () => ({ data: null, error: { message: 'rpc failed' } }),
			} as never,
			'lt-1',
			'off-1',
			'2014-01-01',
		);
		expect(outcome).toEqual([]);
	});

	it('maps joinable class rows from the RPC', async () => {
		const outcome = await fetchPublicSignupJoinableClasses(
			{
				rpc: async () => ({ data: [joinableRow], error: null }),
			} as never,
			'lt-1',
			'off-1',
			'2014-01-01',
		);
		expect(outcome).toEqual([
			{
				id: 'cls-1',
				teacher_name: 'Tom Jansen',
				day_of_week: 1,
				start_time: '16:00',
				duration_minutes: 45,
				frequency: 'weekly',
				price_youth_cents: 2018,
				price_adult_cents: 2442,
				min_age: 8,
				max_age: 12,
				seats_left: 3,
				start_date: '2026-09-01',
			},
		]);
	});

	it('maps an empty teacher name to null', async () => {
		const outcome = await fetchPublicSignupJoinableClasses(
			{
				rpc: async () => ({ data: [{ ...joinableRow, teacher_name: '' }], error: null }),
			} as never,
			'lt-1',
			'off-1',
			'2014-01-01',
		);
		expect(outcome).toEqual([
			{
				id: 'cls-1',
				teacher_name: null,
				day_of_week: 1,
				start_time: '16:00',
				duration_minutes: 45,
				frequency: 'weekly',
				price_youth_cents: 2018,
				price_adult_cents: 2442,
				min_age: 8,
				max_age: 12,
				seats_left: 3,
				start_date: '2026-09-01',
			},
		]);
	});
});
