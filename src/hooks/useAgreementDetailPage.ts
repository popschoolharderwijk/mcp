import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useBreadcrumb } from '@/contexts/BreadcrumbContext';
import { useAuth } from '@/hooks/useAuth';
import {
	type AgreementDetailTabId,
	buildAgreementDetailTabItems,
	isAgreementDetailTabId,
	parseAgreementDetailTab,
	resolveAgreementDetailTabRedirect,
	resolveAgreementDetailTabRoute,
} from '@/lib/agreements/agreementDetailTabsHelpers';
import { agreementBreadcrumbItems } from '@/lib/agreements/agreementWizardHelpers';
import { type AgreementAgendaFocus, runWizardLoad } from '@/pages/agreementWizardLoaders';
import type { AgreementTableRow } from '@/types/lesson-agreements';

type AgreementDetailGate =
	| { kind: 'loading' }
	| { kind: 'redirect'; to: string }
	| {
			kind: 'ready';
			agreement: AgreementTableRow;
			roomName: string | null;
			agendaFocus: AgreementAgendaFocus | null;
	  };

function resolveAgreementDetailPageGate(input: {
	agreement: AgreementTableRow | null;
	roomName: string | null;
	agendaFocus: AgreementAgendaFocus | null;
	tabRedirectTo: string | null;
}): AgreementDetailGate {
	if (!input.agreement) return { kind: 'loading' };
	if (input.tabRedirectTo) return { kind: 'redirect', to: input.tabRedirectTo };
	return {
		kind: 'ready',
		agreement: input.agreement,
		roomName: input.roomName,
		agendaFocus: input.agendaFocus,
	};
}

export function useAgreementDetailPage() {
	const { id, tab: tabParam } = useParams<{ id: string; tab?: string }>();
	const navigate = useNavigate();
	const { isPrivileged, isLoading: authLoading } = useAuth();
	const { setBreadcrumbSuffix } = useBreadcrumb();

	const [agreement, setAgreement] = useState<AgreementTableRow | null>(null);
	const [roomName, setRoomName] = useState<string | null>(null);
	const [agendaFocus, setAgendaFocus] = useState<AgreementAgendaFocus | null>(null);
	const [, setLoading] = useState(true);
	const [reloadToken, setReloadToken] = useState(0);

	const canViewStripe = isPrivileged;
	const activeTab = parseAgreementDetailTab(tabParam);
	const tabRedirectTo = id && !authLoading ? resolveAgreementDetailTabRedirect(id, tabParam, canViewStripe) : null;

	const reloadAgreement = useCallback(() => {
		setReloadToken((token) => token + 1);
	}, []);

	useEffect(() => {
		if (!id) {
			setAgreement(null);
			setRoomName(null);
			setAgendaFocus(null);
			setLoading(false);
			return;
		}
		let cancelled = false;
		void reloadToken;
		let keepContent = false;
		setAgreement((current) => {
			if (current?.id === id) {
				keepContent = true;
				return current;
			}
			return null;
		});
		if (!keepContent) setLoading(true);
		void runWizardLoad('agreement', { id, navigate }).then((result) => {
			if (cancelled || !result) return;
			setAgreement(result.agreement);
			setRoomName(result.roomName);
			setAgendaFocus(result.agendaFocus);
			setLoading(false);
		});
		return () => {
			cancelled = true;
		};
	}, [id, navigate, reloadToken]);

	useEffect(() => {
		const suffix = agreementBreadcrumbItems(agreement === null, true, agreement, id);
		if (!suffix) {
			setBreadcrumbSuffix([]);
			return;
		}
		setBreadcrumbSuffix(suffix);
		return () => setBreadcrumbSuffix([]);
	}, [agreement, id, setBreadcrumbSuffix]);

	const onTabChange = (tab: AgreementDetailTabId) => {
		if (!id) return;
		navigate(resolveAgreementDetailTabRoute(id, tab));
	};

	return {
		pageGate: resolveAgreementDetailPageGate({
			agreement,
			roomName,
			agendaFocus,
			tabRedirectTo,
		}),
		activeTab,
		canViewStripe,
		tabItems: buildAgreementDetailTabItems(canViewStripe),
		isTabId: isAgreementDetailTabId,
		onTabChange,
		reloadAgreement,
	};
}
