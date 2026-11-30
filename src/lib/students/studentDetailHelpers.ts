import type { SignupRequestDetail } from '@/components/students/SignupRequestDialog';
import type { StudentDetailTabId } from '@/lib/students/studentDetailTabsHelpers';
import { getUserInitials } from '@/lib/user-initials';
import type { LessonAgreementWithTeacher } from '@/types/lesson-agreements';
import type { ProfileAddressFields } from '@/types/profile-address';
import type { Student } from '@/types/students';

export interface StudentProfileData extends ProfileAddressFields {
	user_id: string;
	email: string;
	first_name: string | null;
	last_name: string | null;
	phone_number: string | null;
	avatar_url: string | null;
	date_of_birth: string | null;
}

export function buildStudentInitials(profile: StudentProfileData): string {
	return getUserInitials(profile);
}

export function buildStudentAvatarFallback(profile: StudentProfileData, initials: string): string {
	return initials.toUpperCase() || profile.email.slice(0, 2).toUpperCase();
}

export function formatStudentPhoneSubtitle(email: string, phoneNumber: string | null): string {
	return phoneNumber ? `${email} · ${phoneNumber}` : email;
}

type StudentDetailViewState = 'redirect' | 'loading' | 'not-found' | 'content';

/** Full-page skeleton only when there is nothing to show yet; refresh keeps content. */
function resolveStudentDetailViewState(
	authLoading: boolean,
	canView: boolean,
	loading: boolean,
	hasProfile: boolean,
): StudentDetailViewState {
	if (!authLoading && !canView) return 'redirect';
	if (authLoading && !hasProfile) return 'loading';
	if (loading && !hasProfile) return 'loading';
	if (!hasProfile) return 'not-found';
	return 'content';
}

function resolveStudentDetailRedirectPath(viewState: StudentDetailViewState): string | null {
	if (viewState === 'redirect') return '/';
	if (viewState === 'not-found') return '/students';
	return null;
}

type StudentDetailRenderTarget = '/' | '/students' | 'loading' | 'content';

function resolveStudentDetailRenderTarget(
	viewState: StudentDetailViewState,
	hasProfile: boolean,
): StudentDetailRenderTarget {
	const redirectPath = resolveStudentDetailRedirectPath(viewState);
	if (redirectPath === '/') return '/';
	if (redirectPath === '/students') return '/students';
	if (viewState === 'loading') return 'loading';
	if (!hasProfile) return '/students';
	return 'content';
}

export type StudentDetailPageContent =
	| { kind: 'loading' }
	| { kind: 'redirect'; to: '/' | '/students' }
	| {
			kind: 'body';
			profile: StudentProfileData;
			student: Student;
			userId: string;
			agreements: LessonAgreementWithTeacher[];
			signupRequests: SignupRequestDetail[];
	  };

export function resolveStudentDetailPageContent(args: {
	authLoading: boolean;
	canView: boolean;
	loading: boolean;
	profile: StudentProfileData | null;
	student: Student | null;
	userId: string | undefined;
	agreements: LessonAgreementWithTeacher[];
	signupRequests: SignupRequestDetail[];
}): StudentDetailPageContent {
	const hasProfile = Boolean(args.profile && args.student);
	const viewState = resolveStudentDetailViewState(args.authLoading, args.canView, args.loading, hasProfile);
	const renderTarget = resolveStudentDetailRenderTarget(viewState, hasProfile);

	if (renderTarget === 'loading') return { kind: 'loading' };
	if (renderTarget === '/') return { kind: 'redirect', to: '/' };
	if (renderTarget === '/students') return { kind: 'redirect', to: '/students' };
	if (!args.profile || !args.student || !args.userId) return { kind: 'redirect', to: '/students' };

	return {
		kind: 'body',
		profile: args.profile,
		student: args.student,
		userId: args.userId,
		agreements: args.agreements,
		signupRequests: args.signupRequests,
	};
}

export type StudentDetailScreen =
	| { kind: 'navigate'; to: string }
	| { kind: 'loading' }
	| {
			kind: 'body';
			activeTab: StudentDetailTabId;
			profile: StudentProfileData;
			student: Student;
			userId: string;
			agreements: LessonAgreementWithTeacher[];
			signupRequests: SignupRequestDetail[];
	  };

/** Merge tab-route state with page content into a single render decision. */
export function resolveStudentDetailScreen(args: {
	tabRedirectTo: string | null;
	activeTab: StudentDetailTabId | null;
	content: StudentDetailPageContent;
}): StudentDetailScreen {
	if (args.tabRedirectTo) return { kind: 'navigate', to: args.tabRedirectTo };
	if (args.content.kind === 'loading') return { kind: 'loading' };
	if (args.content.kind === 'redirect') return { kind: 'navigate', to: args.content.to };
	if (!args.activeTab) return { kind: 'loading' };
	return {
		kind: 'body',
		activeTab: args.activeTab,
		profile: args.content.profile,
		student: args.content.student,
		userId: args.content.userId,
		agreements: args.content.agreements,
		signupRequests: args.content.signupRequests,
	};
}
