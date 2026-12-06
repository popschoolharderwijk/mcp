import { describe, expect, it } from 'bun:test';
import { computeSidebarNavVisibility } from '../../../src/hooks/sidebarNavVisibilityHelpers';

const baseInput = {
	isAdmin: false,
	isSiteAdmin: false,
	isPrivileged: false,
	isTeacher: false,
	hasOwnedProjects: false,
	ownedProjectsLoading: false,
	hasActiveTrial: false,
	activeTrialLoading: false,
};

describe('computeSidebarNavVisibility', () => {
	it('shows admin and teacher nav for site admins', () => {
		expect(
			computeSidebarNavVisibility({
				...baseInput,
				isSiteAdmin: true,
				isPrivileged: true,
			}),
		).toEqual({
			isStudent: false,
			isTeacher: false,
			showAdminNav: true,
			showTeachersNav: true,
			showStudentsNav: true,
			showReportsNav: true,
			showProjectsNav: true,
			showMyTrialNav: false,
		});
	});

	it('marks plain teachers as non-students with reports nav', () => {
		expect(
			computeSidebarNavVisibility({
				...baseInput,
				isTeacher: true,
			}),
		).toEqual({
			isStudent: false,
			isTeacher: true,
			showAdminNav: false,
			showTeachersNav: false,
			showStudentsNav: false,
			showReportsNav: true,
			showProjectsNav: false,
			showMyTrialNav: false,
		});
	});

	it('shows projects nav for teachers with owned projects after loading', () => {
		expect(
			computeSidebarNavVisibility({
				...baseInput,
				isTeacher: true,
				hasOwnedProjects: true,
			}).showProjectsNav,
		).toBe(true);
	});

	it('hides projects nav while owned projects are loading', () => {
		expect(
			computeSidebarNavVisibility({
				...baseInput,
				isTeacher: true,
				hasOwnedProjects: true,
				ownedProjectsLoading: true,
			}).showProjectsNav,
		).toBe(false);
	});

	it('treats non-privileged non-teachers as students', () => {
		expect(computeSidebarNavVisibility(baseInput).isStudent).toBe(true);
	});

	it('shows my-trial nav only when a student has an active trial', () => {
		expect(computeSidebarNavVisibility({ ...baseInput, hasActiveTrial: true }).showMyTrialNav).toBe(true);
	});

	it('hides my-trial nav while active trial status is loading', () => {
		expect(
			computeSidebarNavVisibility({
				...baseInput,
				hasActiveTrial: true,
				activeTrialLoading: true,
			}).showMyTrialNav,
		).toBe(false);
	});

	it('hides my-trial nav for students without an active trial', () => {
		expect(computeSidebarNavVisibility(baseInput).showMyTrialNav).toBe(false);
	});
});
