import { describe, expect, it } from 'bun:test';
import { computeGroupMemberSyncPlan } from '../../../src/components/lesson-groups/wizard/lessonGroupMemberSyncPlan';

describe('computeGroupMemberSyncPlan', () => {
	it('computes students to add and agreements to end', () => {
		expect(
			computeGroupMemberSyncPlan(
				[
					{ id: 'agr-1', student_user_id: 'student-1', start_date: '2026-09-01' },
					{ id: 'agr-2', student_user_id: 'student-2', start_date: '2026-09-01' },
				],
				['student-2', 'student-3'],
			),
		).toEqual({
			toAdd: ['student-3'],
			toRemove: [{ id: 'agr-1', start_date: '2026-09-01' }],
		});
	});
});
