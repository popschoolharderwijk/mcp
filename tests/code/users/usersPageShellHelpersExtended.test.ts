import { describe, expect, it } from 'bun:test';
import {
	buildUsersPageRowActions,
	createUsersPageRoleFilterSetter,
} from '../../../src/lib/users/usersPageShellHelpers';

describe('createUsersPageRoleFilterSetter', () => {
	it('updates selectedRole in filters', () => {
		let nextFilters: Record<string, unknown> = { selectedRole: null };
		const setFilters = (updater: (prev: Record<string, unknown>) => Record<string, unknown>) => {
			nextFilters = updater(nextFilters);
		};
		const setter = createUsersPageRoleFilterSetter(setFilters);
		setter('staff');
		expect(nextFilters.selectedRole).toBe('staff');
	});
});

describe('buildUsersPageRowActions', () => {
	it('returns edit action for admins', () => {
		const actions = buildUsersPageRowActions({
			isAdmin: true,
			isSiteAdmin: false,
			onEdit: () => undefined,
		});
		expect(actions?.onEdit).toBeDefined();
	});

	it('returns undefined when user cannot manage', () => {
		expect(
			buildUsersPageRowActions({
				isAdmin: false,
				isSiteAdmin: false,
				onEdit: () => undefined,
			}),
		).toBeUndefined();
	});
});
