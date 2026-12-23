import { describe, expect, it } from 'bun:test';
import { hasSignupRequestParentInfo } from '../../../src/lib/students/signupRequestDialogHelpers';

const baseRequest = {
	id: 'req-1',
	first_name: 'Jan',
	last_name: 'Jansen',
	email: 'jan@example.com',
	phone_number: null,
	parent_name: null,
	parent_email: null,
	parent_phone_number: null,
	date_of_birth: '2010-05-01',
	notes: null,
	status: 'pending' as const,
	created_at: '2026-01-01',
	processed_at: null,
	lesson_type_name: 'Piano',
	lesson_form_name: 'Privé',
	scheduled_class_label: null,
	option_label: null,
};

describe('hasSignupRequestParentInfo', () => {
	it('returns false when parent fields are empty', () => {
		expect(hasSignupRequestParentInfo(baseRequest)).toBe(false);
	});

	it('returns true when parent email exists', () => {
		expect(hasSignupRequestParentInfo({ ...baseRequest, parent_email: 'ouder@example.com' })).toBe(true);
	});
});
