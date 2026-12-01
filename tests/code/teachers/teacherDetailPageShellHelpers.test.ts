import { describe, expect, it } from 'bun:test';
import {
	resolveTeacherDetailPageGate,
	resolveTeacherDetailScreen,
} from '../../../src/lib/teachers/teacherDetailPageShellHelpers';
import type { Teacher } from '../../../src/types/teachers';

const teacher = { user_id: 'teacher-1' } as Teacher;

describe('resolveTeacherDetailPageGate', () => {
	it('returns loading while auth is loading', () => {
		expect(
			resolveTeacherDetailPageGate({
				authLoading: true,
				targetTeacherUserId: 'teacher-1',
				canAccess: true,
				loading: false,
				hasProfile: false,
			}),
		).toBe('loading');
	});

	it('returns denied when user lacks access', () => {
		expect(
			resolveTeacherDetailPageGate({
				authLoading: false,
				targetTeacherUserId: 'teacher-1',
				canAccess: false,
				loading: false,
				hasProfile: false,
			}),
		).toBe('denied');
	});

	it('returns profile-loading while profile loads', () => {
		expect(
			resolveTeacherDetailPageGate({
				authLoading: false,
				targetTeacherUserId: 'teacher-1',
				canAccess: true,
				loading: true,
				hasProfile: false,
			}),
		).toBe('profile-loading');
	});

	it('returns ready when profile is available', () => {
		expect(
			resolveTeacherDetailPageGate({
				authLoading: false,
				targetTeacherUserId: 'teacher-1',
				canAccess: true,
				loading: false,
				hasProfile: true,
			}),
		).toBe('ready');
	});
});

describe('resolveTeacherDetailScreen', () => {
	it('navigates when the tab needs a redirect', () => {
		expect(
			resolveTeacherDetailScreen({
				tabRedirectTo: '/teachers/teacher-1/profile',
				pageGate: 'ready',
				targetTeacherUserId: 'teacher-1',
				teacherProfile: teacher,
			}),
		).toEqual({ kind: 'navigate', to: '/teachers/teacher-1/profile' });
	});

	it('keeps loading instead of redirecting while auth gate is loading', () => {
		expect(
			resolveTeacherDetailScreen({
				tabRedirectTo: '/teachers/teacher-1/profile',
				pageGate: 'loading',
				targetTeacherUserId: null,
				teacherProfile: null,
			}),
		).toEqual({ kind: 'loading' });
	});

	it('navigates home when access is denied', () => {
		expect(
			resolveTeacherDetailScreen({
				tabRedirectTo: null,
				pageGate: 'denied',
				targetTeacherUserId: 'teacher-1',
				teacherProfile: teacher,
			}),
		).toEqual({ kind: 'navigate', to: '/' });
	});

	it('shows loading while gate or profile is incomplete', () => {
		expect(
			resolveTeacherDetailScreen({
				tabRedirectTo: null,
				pageGate: 'loading',
				targetTeacherUserId: null,
				teacherProfile: null,
			}),
		).toEqual({ kind: 'loading' });
		expect(
			resolveTeacherDetailScreen({
				tabRedirectTo: null,
				pageGate: 'ready',
				targetTeacherUserId: 'teacher-1',
				teacherProfile: null,
			}),
		).toEqual({ kind: 'loading' });
	});

	it('returns ready with teacher data', () => {
		expect(
			resolveTeacherDetailScreen({
				tabRedirectTo: null,
				pageGate: 'ready',
				targetTeacherUserId: 'teacher-1',
				teacherProfile: teacher,
			}),
		).toEqual({
			kind: 'ready',
			targetTeacherUserId: 'teacher-1',
			teacherProfile: teacher,
		});
	});
});
