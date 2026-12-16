import type { QuickFilterGroup } from '@/components/ui/data-table';
import { getSignupRequestsQuickFilters, type SignupRequestsView } from '@/lib/signup-requests/signupRequestStatuses';
import type { SignupRequestRowBase } from '@/lib/signup-requests/signupRequestsPageHelpers';
import type { ScheduleTrialLessonSignupRequestPrefill } from '@/lib/trial-lessons/scheduleTrialLessonHelpers';

type SignupRequestsPageGate = 'loading' | 'denied' | 'ready';

export function canLoadSignupRequestsPage(
	isPrivileged: boolean,
	isTeacher: boolean,
	view: SignupRequestsView,
): boolean {
	if (isPrivileged) return true;
	return isTeacher && view === 'trials';
}

export function resolveSignupRequestsPageGate(
	isLoading: boolean,
	isPrivileged: boolean,
	options: { view: SignupRequestsView; isTeacher: boolean },
): SignupRequestsPageGate {
	if (isLoading) return 'loading';
	if (canLoadSignupRequestsPage(isPrivileged, options.isTeacher, options.view)) return 'ready';
	return 'denied';
}

export function buildSignupRequestStatusQuickFilter(
	view: SignupRequestsView,
	value: string | null,
	onChange: (value: string | null) => void,
): QuickFilterGroup {
	const filters = getSignupRequestsQuickFilters(view);
	return {
		label: 'Status',
		value,
		showAllOption: true,
		allOptionLabel: 'Alle',
		options: filters.map((filter) => ({
			id: filter.value ?? filter.id,
			label: filter.label,
		})),
		onChange,
	};
}

export function buildScheduleTrialSignupRequestPayload(
	trialFor: SignupRequestRowBase | null,
): ScheduleTrialLessonSignupRequestPrefill | null {
	if (!trialFor) return null;
	return {
		id: trialFor.id,
		first_name: trialFor.applicant?.first_name ?? trialFor.first_name,
		last_name: trialFor.applicant?.last_name ?? trialFor.last_name,
		email: trialFor.applicant?.email ?? trialFor.email,
		student_user_id: trialFor.applicant?.user_id ?? null,
		avatar_url: trialFor.applicant?.avatar_url ?? null,
		lesson_type_id: trialFor.lesson_type_id,
		lesson_type_option_id: trialFor.lesson_type_option_id,
		lesson_type_name: trialFor.lesson_type_name,
		notes: trialFor.notes,
	};
}

export function resolveSignupRequestDialogInitialTab(view: SignupRequestsView): 'signup' | 'trial' {
	return view === 'trials' ? 'trial' : 'signup';
}

export function resolveSignupRequestsSearchPlaceholder(includeTrialTeacher: boolean): string {
	if (includeTrialTeacher) return 'Zoeken op naam, e-mail, lestype of docent...';
	return 'Zoeken op naam, e-mail of lestype...';
}

export function resolveSignupRequestsNavItem(view: SignupRequestsView): 'trialLessons' | 'signupRequests' {
	return view === 'trials' ? 'trialLessons' : 'signupRequests';
}

export function resolveSignupRequestsEmptyMessage(view: SignupRequestsView, statusFilter: string | null): string {
	if (view !== 'trials') return 'Geen aanmeldingen gevonden.';
	if (statusFilter === 'open') return 'Geen open proeflessen.';
	return 'Geen proeflessen gevonden.';
}
