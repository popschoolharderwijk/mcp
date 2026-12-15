import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useBreadcrumb } from '@/contexts/BreadcrumbContext';
import { useAuth } from '@/hooks/useAuth';
import {
	type AgreementDetailTabId,
	buildAgreementDetailTabItems,
	isAgreementDetailTabId,
	parseAgreementDetailTab,
	resolveAgreementDetailAgendaFocusUserId,
	resolveAgreementDetailPageAccess,
	resolveAgreementDetailTabRedirectIfReady,
	resolveAgreementDetailTabRoute,
	resolveCurrentAgreementForDetailRoute,
} from '@/lib/agreements/agreementDetailTabsHelpers';
import { type AgreementAgendaFocus, runWizardLoad } from '@/pages/agreementWizardLoaders';
import type { AgreementTableRow } from '@/types/lesson-agreements';

function agreementDetailBreadcrumbSuffix(agreement: AgreementTableRow, id: string) {
	const studentName = [agreement.student.first_name, agreement.student.last_name].filter(Boolean).join(' ');
	const label = studentName ? `${studentName} (${agreement.lesson_type.name})` : agreement.lesson_type.name;
	return [{ label, href: `/agreements/${id}` }];
}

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

function useAgreementDetailLoad(id: string | undefined, navigate: ReturnType<typeof useNavigate>, reloadToken: number) {
	const [agreement, setAgreement] = useState<AgreementTableRow | null>(null);
	const [roomName, setRoomName] = useState<string | null>(null);
	const [agendaFocus, setAgendaFocus] = useState<AgreementAgendaFocus | null>(null);

	useEffect(() => {
		if (!id) {
			setAgreement(null);
			setRoomName(null);
			setAgendaFocus(null);
			return;
		}
		let cancelled = false;
		void reloadToken;
		setAgreement((current) => (current?.id === id ? current : null));
		void runWizardLoad('agreement', { id, navigate }).then((result) => {
			if (cancelled || !result) return;
			setAgreement(result.agreement);
			setRoomName(result.roomName);
			setAgendaFocus(result.agendaFocus);
		});
		return () => {
			cancelled = true;
		};
	}, [id, navigate, reloadToken]);

	return { agreement, roomName, agendaFocus };
}

function useAgreementDetailBreadcrumb(agreement: AgreementTableRow | null, id: string | undefined) {
	const { setBreadcrumbSuffix } = useBreadcrumb();
	useEffect(() => {
		if (!agreement || !id) {
			setBreadcrumbSuffix([]);
			return;
		}
		setBreadcrumbSuffix(agreementDetailBreadcrumbSuffix(agreement, id));
		return () => setBreadcrumbSuffix([]);
	}, [agreement, id, setBreadcrumbSuffix]);
}

export function useAgreementDetailPage() {
	const { id, tab: tabParam } = useParams<{ id: string; tab?: string }>();
	const navigate = useNavigate();
	const { user, isPrivileged, isLoading: authLoading } = useAuth();
	const [reloadToken, setReloadToken] = useState(0);
	const { agreement, roomName, agendaFocus } = useAgreementDetailLoad(id, navigate, reloadToken);

	const currentAgreement = resolveCurrentAgreementForDetailRoute(agreement, id);
	const access = resolveAgreementDetailPageAccess({
		agreement: currentAgreement,
		isPrivileged,
		viewerUserId: user?.id,
	});
	const agendaFocusUserId = resolveAgreementDetailAgendaFocusUserId({
		agreement: currentAgreement,
		isPrivileged,
		viewerUserId: user?.id,
	});
	const activeTab = parseAgreementDetailTab(tabParam);
	const tabRedirectTo = resolveAgreementDetailTabRedirectIfReady({
		agreementId: id,
		authLoading,
		agreement: currentAgreement,
		tabParam,
		access,
	});

	useAgreementDetailBreadcrumb(currentAgreement, id);

	const reloadAgreement = useCallback(() => {
		setReloadToken((token) => token + 1);
	}, []);

	const onTabChange = (tab: AgreementDetailTabId) => {
		if (!id) return;
		navigate(resolveAgreementDetailTabRoute(id, tab));
	};

	return {
		pageGate: resolveAgreementDetailPageGate({
			agreement: currentAgreement,
			roomName,
			agendaFocus,
			tabRedirectTo,
		}),
		activeTab,
		access,
		agendaFocusUserId,
		tabItems: buildAgreementDetailTabItems(access),
		isTabId: isAgreementDetailTabId,
		onTabChange,
		reloadAgreement,
	};
}
