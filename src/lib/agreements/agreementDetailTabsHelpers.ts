export type AgreementDetailTabId = 'overview' | 'stripe' | 'manage';

const AGREEMENT_DETAIL_TABS = new Set<AgreementDetailTabId>(['overview', 'stripe', 'manage']);

const DEFAULT_AGREEMENT_DETAIL_TAB: AgreementDetailTabId = 'overview';

const AGREEMENT_DETAIL_TAB_ITEMS: {
	value: AgreementDetailTabId;
	label: string;
	tone?: 'default' | 'destructive';
}[] = [
	{ value: 'overview', label: 'Overzicht' },
	{ value: 'stripe', label: 'Betaling' },
	{ value: 'manage', label: 'Beheer', tone: 'destructive' },
];

export type AgreementDetailAccess = {
	canViewStripe: boolean;
	canCancel: boolean;
	canDelete: boolean;
	canEditAgreement: boolean;
	canShowManageTab: boolean;
	allowStaffStripeActions: boolean;
	teacherInteractive: boolean;
};

type AgreementDetailAccessInput = {
	isPrivileged: boolean;
	viewerUserId: string | null | undefined;
	studentUserId: string;
	isActive: boolean;
	cancellationRequestedAt: string | null | undefined;
	commitmentEnd: string | null | undefined;
};

const EMPTY_AGREEMENT_DETAIL_ACCESS: AgreementDetailAccess = {
	canViewStripe: false,
	canCancel: false,
	canDelete: false,
	canEditAgreement: false,
	canShowManageTab: false,
	allowStaffStripeActions: false,
	teacherInteractive: false,
};

export function resolveAgreementDetailAccess(input: AgreementDetailAccessInput): AgreementDetailAccess {
	const isAgreementStudent = Boolean(input.viewerUserId) && input.viewerUserId === input.studentUserId;
	const canCancelAuthorized = input.isPrivileged || isAgreementStudent;
	const canCancel =
		canCancelAuthorized && !input.cancellationRequestedAt && input.isActive && input.commitmentEnd != null;
	const canDelete = input.isPrivileged;
	const canShowManageTab = canDelete || canCancel;

	return {
		canViewStripe: input.isPrivileged || isAgreementStudent,
		canCancel,
		canDelete,
		canEditAgreement: input.isPrivileged,
		canShowManageTab,
		allowStaffStripeActions: input.isPrivileged,
		teacherInteractive: input.isPrivileged,
	};
}

/** Drop stale agreement rows when the route id changes before reload finishes. */
export function resolveCurrentAgreementForDetailRoute<T extends { id: string }>(
	agreement: T | null,
	routeId: string | undefined,
): T | null {
	if (!agreement || !routeId || agreement.id !== routeId) return null;
	return agreement;
}

export function resolveAgreementDetailPageAccess(input: {
	agreement: {
		student_user_id: string;
		is_active: boolean;
		cancellation_requested_at: string | null | undefined;
		commitment_end: string | null | undefined;
	} | null;
	isPrivileged: boolean;
	viewerUserId: string | null | undefined;
}): AgreementDetailAccess {
	if (!input.agreement) return EMPTY_AGREEMENT_DETAIL_ACCESS;
	return resolveAgreementDetailAccess({
		isPrivileged: input.isPrivileged,
		viewerUserId: input.viewerUserId,
		studentUserId: input.agreement.student_user_id,
		isActive: input.agreement.is_active,
		cancellationRequestedAt: input.agreement.cancellation_requested_at,
		commitmentEnd: input.agreement.commitment_end,
	});
}

export function resolveAgreementDetailAgendaFocusUserId(input: {
	agreement: { student_user_id: string; teacher_user_id: string } | null;
	isPrivileged: boolean;
	viewerUserId: string | null | undefined;
}): string | null {
	if (!input.agreement) return null;
	return resolveAgreementAgendaFocusUserId({
		isPrivileged: input.isPrivileged,
		viewerUserId: input.viewerUserId,
		studentUserId: input.agreement.student_user_id,
		teacherUserId: input.agreement.teacher_user_id,
	});
}

export function resolveAgreementDetailTabRedirectIfReady(input: {
	agreementId: string | undefined;
	authLoading: boolean;
	agreement: { id: string } | null;
	tabParam: string | undefined;
	access: Pick<AgreementDetailAccess, 'canViewStripe' | 'canShowManageTab'>;
}): string | null {
	if (!input.agreementId || input.authLoading || !input.agreement) return null;
	return resolveAgreementDetailTabRedirect(input.agreementId, input.tabParam, input.access);
}

/** Staff/teacher: teacher agenda. Agreement student: own agenda. Otherwise omit. */
export function resolveAgreementAgendaFocusUserId(input: {
	isPrivileged: boolean;
	viewerUserId: string | null | undefined;
	studentUserId: string;
	teacherUserId: string;
}): string | null {
	if (input.isPrivileged) return input.teacherUserId;
	if (input.viewerUserId && input.viewerUserId === input.studentUserId) return input.studentUserId;
	if (input.viewerUserId && input.viewerUserId === input.teacherUserId) return input.teacherUserId;
	return null;
}

export function isAgreementDetailTabId(value: string): value is AgreementDetailTabId {
	return AGREEMENT_DETAIL_TABS.has(value as AgreementDetailTabId);
}

export function parseAgreementDetailTab(tab: string | undefined): AgreementDetailTabId {
	return tab && isAgreementDetailTabId(tab) ? tab : DEFAULT_AGREEMENT_DETAIL_TAB;
}

export function resolveAgreementDetailTabRoute(agreementId: string, tab: AgreementDetailTabId): string {
	if (tab === DEFAULT_AGREEMENT_DETAIL_TAB) return `/agreements/${agreementId}`;
	return `/agreements/${agreementId}/${tab}`;
}

export function resolveAgreementDetailTabRedirect(
	agreementId: string,
	tabParam: string | undefined,
	access: Pick<AgreementDetailAccess, 'canViewStripe' | 'canShowManageTab'>,
): string | null {
	if (tabParam === undefined || tabParam === '') {
		return null;
	}

	const resolved = parseAgreementDetailTab(tabParam);
	if (resolved === 'stripe' && !access.canViewStripe) {
		return resolveAgreementDetailTabRoute(agreementId, DEFAULT_AGREEMENT_DETAIL_TAB);
	}
	if (resolved === 'manage' && !access.canShowManageTab) {
		return resolveAgreementDetailTabRoute(agreementId, DEFAULT_AGREEMENT_DETAIL_TAB);
	}

	const canonical = resolveAgreementDetailTabRoute(agreementId, resolved);
	const current = `/agreements/${agreementId}/${tabParam}`;
	if (current === canonical) return null;
	return canonical;
}

export function buildAgreementDetailTabItems(
	access: Pick<AgreementDetailAccess, 'canViewStripe' | 'canShowManageTab'>,
): typeof AGREEMENT_DETAIL_TAB_ITEMS {
	return AGREEMENT_DETAIL_TAB_ITEMS.filter((item) => {
		if (item.value === 'overview') return true;
		if (item.value === 'stripe') return access.canViewStripe;
		return access.canShowManageTab;
	});
}
