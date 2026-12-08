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

export function useAgreementDetailPage() {
	const { id, tab: tabParam } = useParams<{ id: string; tab?: string }>();
	const navigate = useNavigate();
	const { isPrivileged, isLoading: authLoading } = useAuth();
	const { setBreadcrumbSuffix } = useBreadcrumb();

	const [agreement, setAgreement] = useState<AgreementTableRow | null>(null);
	const [roomName, setRoomName] = useState<string | null>(null);
	const [agendaFocus, setAgendaFocus] = useState<AgreementAgendaFocus | null>(null);
	const [loading, setLoading] = useState(true);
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
		let keepContent = false;
		setAgreement((current) => {
			if (current?.id === id) {
				keepContent = true;
				return current;
			}
			return null;
		});
		if (!keepContent) {
			setLoading(true);
		}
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

	let pageGate: AgreementDetailGate;
	if (!id || (!agreement && (authLoading || loading))) {
		pageGate = { kind: 'loading' };
	} else if (tabRedirectTo) {
		pageGate = { kind: 'redirect', to: tabRedirectTo };
	} else if (agreement) {
		pageGate = { kind: 'ready', agreement, roomName, agendaFocus };
	} else {
		pageGate = { kind: 'loading' };
	}

	return {
		pageGate,
		activeTab,
		canViewStripe,
		tabItems: buildAgreementDetailTabItems(canViewStripe),
		isTabId: isAgreementDetailTabId,
		onTabChange,
		reloadAgreement,
	};
}
