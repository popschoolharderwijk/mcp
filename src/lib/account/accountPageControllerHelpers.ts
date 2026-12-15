export type AccountTab = 'personal' | 'address' | 'parent' | 'appearance' | 'security' | 'danger';

const ACCOUNT_TABS: readonly AccountTab[] = [
	'personal',
	'address',
	'parent',
	'appearance',
	'security',
	'danger',
] as const;

export function resolveAccountTabRoute(tab: AccountTab): string {
	const routes: Record<AccountTab, string> = {
		personal: '/account/personal',
		address: '/account/address',
		parent: '/account/parent',
		appearance: '/account/appearance',
		security: '/account/security',
		danger: '/account/danger',
	};
	return routes[tab];
}

export function isAccountTab(value: string): value is AccountTab {
	return (ACCOUNT_TABS as readonly string[]).includes(value);
}

/** Parent tab only when the signed-in user has a students row. */
export function resolveAccountTabRedirect(tab: AccountTab, hasStudentRecord: boolean): AccountTab | null {
	if (tab === 'parent' && !hasStudentRecord) return 'personal';
	return null;
}

export function buildAccountTabItems(
	hasStudentRecord: boolean,
): { value: AccountTab; label: string; tone?: 'destructive' }[] {
	return [
		{ value: 'personal', label: 'Gegevens' },
		{ value: 'address', label: 'Adres' },
		...(hasStudentRecord ? [{ value: 'parent' as const, label: 'Ouder/voogd' }] : []),
		{ value: 'appearance', label: 'Weergave' },
		{ value: 'security', label: 'Beveiliging' },
		{ value: 'danger', label: 'Account verwijderen', tone: 'destructive' as const },
	];
}
