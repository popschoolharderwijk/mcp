export type AgreementDetailTabId = 'overview' | 'stripe';

const AGREEMENT_DETAIL_TABS = new Set<AgreementDetailTabId>(['overview', 'stripe']);

const DEFAULT_AGREEMENT_DETAIL_TAB: AgreementDetailTabId = 'overview';

const AGREEMENT_DETAIL_TAB_ITEMS: { value: AgreementDetailTabId; label: string }[] = [
	{ value: 'overview', label: 'Overzicht' },
	{ value: 'stripe', label: 'Stripe' },
];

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

export function resolveAgreementDetailEditRoute(agreementId: string): string {
	return `/agreements/${agreementId}/edit`;
}

export function resolveAgreementDetailTabRedirect(
	agreementId: string,
	tabParam: string | undefined,
	canViewStripe: boolean,
): string | null {
	if (tabParam === undefined || tabParam === '') {
		return null;
	}

	const resolved = parseAgreementDetailTab(tabParam);
	if (resolved === 'stripe' && !canViewStripe) {
		return resolveAgreementDetailTabRoute(agreementId, DEFAULT_AGREEMENT_DETAIL_TAB);
	}

	const canonical = resolveAgreementDetailTabRoute(agreementId, resolved);
	const current = `/agreements/${agreementId}/${tabParam}`;
	if (current === canonical) return null;
	return canonical;
}

export function buildAgreementDetailTabItems(canViewStripe: boolean): { value: AgreementDetailTabId; label: string }[] {
	if (canViewStripe) return [...AGREEMENT_DETAIL_TAB_ITEMS];
	return AGREEMENT_DETAIL_TAB_ITEMS.filter((item) => item.value !== 'stripe');
}
