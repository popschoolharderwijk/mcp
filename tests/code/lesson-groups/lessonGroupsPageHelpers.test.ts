import { describe, expect, it } from 'bun:test';
import { formatClassParticipantLabel } from '../../../src/lib/lesson-groups/lessonGroupsPageHelpers';

describe('formatClassParticipantLabel', () => {
	it('joins first and last name', () => {
		expect(
			formatClassParticipantLabel({
				user_id: 'stu-1',
				first_name: 'Anna',
				last_name: 'Bakker',
				email: 'anna@example.com',
			}),
		).toBe('Anna Bakker');
	});

	it('falls back to email and then Onbekend', () => {
		expect(
			formatClassParticipantLabel({
				user_id: 'stu-2',
				first_name: null,
				last_name: null,
				email: 'bram@example.com',
			}),
		).toBe('bram@example.com');
		expect(
			formatClassParticipantLabel({
				user_id: 'stu-3',
				first_name: null,
				last_name: null,
				email: null,
			}),
		).toBe('Onbekend');
	});
});
