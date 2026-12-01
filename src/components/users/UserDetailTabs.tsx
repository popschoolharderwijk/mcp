import { AgendaView } from '@/components/agenda/AgendaView';
import { PersonDangerTabPanel } from '@/components/profile/PersonDangerTabPanel';
import { ProfileAddressSection } from '@/components/profile/ProfileAddressSection';
import { PageTabs, PageTabsContent } from '@/components/ui/page-tabs';
import { UserProfileSection } from '@/components/users/UserProfileSection';
import {
	buildPersonDetailTabItems,
	isPersonDetailTabId,
	type PersonDetailTabId,
	type PersonDetailTabsVariant,
	resolvePersonDetailTabsLayout,
	resolveShowPersonDangerTab,
} from '@/lib/profile/personDetailTabsHelpers';
import { profileAddressFieldsFromRow } from '@/lib/profile/profileAddressSectionHelpers';
import type { UserDetailUser } from '@/lib/users/userDetailPageHelpers';

interface UserDetailTabsProps {
	user: UserDetailUser;
	includeAgenda: boolean;
	includeDanger?: boolean;
	activeTab: PersonDetailTabId;
	onTabChange: (tab: PersonDetailTabId) => void;
	onUpdate: () => void;
	onDeleteClick?: () => void;
	canEdit?: boolean;
	/** Full page vs peek dialog shell. */
	variant?: PersonDetailTabsVariant;
}

function UserDetailAgendaTab({
	includeAgenda,
	userId,
	canEdit,
	agendaPanelClassName,
	agendaLayout,
}: {
	includeAgenda: boolean;
	userId: string;
	canEdit: boolean;
	agendaPanelClassName: string | undefined;
	agendaLayout: 'embedded' | 'page';
}) {
	if (!includeAgenda) return null;
	return (
		<PageTabsContent value="agenda" className={agendaPanelClassName}>
			<AgendaView userId={userId} canEdit={canEdit} layout={agendaLayout} />
		</PageTabsContent>
	);
}

export function UserDetailTabs({
	user,
	includeAgenda,
	includeDanger = false,
	activeTab,
	onTabChange,
	onUpdate,
	onDeleteClick,
	canEdit = true,
	variant = 'full',
}: UserDetailTabsProps) {
	const layout = resolvePersonDetailTabsLayout(variant);
	const showDanger = resolveShowPersonDangerTab(includeDanger, layout.isPeek, onDeleteClick);

	return (
		<PageTabs
			value={activeTab}
			onValueChange={onTabChange}
			isTabId={isPersonDetailTabId}
			items={buildPersonDetailTabItems({ includeAgenda, includeDanger: showDanger })}
			className={layout.tabsClassName}
			keepAlive
		>
			<PageTabsContent value="profile" panelWidth={layout.panelWidth} className={layout.formPanelClassName}>
				<UserProfileSection user={user} onUpdate={onUpdate} canEdit={canEdit} />
			</PageTabsContent>

			<PageTabsContent value="address" panelWidth={layout.panelWidth} className={layout.formPanelClassName}>
				<ProfileAddressSection
					userId={user.user_id}
					canEdit={canEdit}
					initialAddress={profileAddressFieldsFromRow(user)}
					onUpdate={onUpdate}
					idPrefix="user-address"
				/>
			</PageTabsContent>

			<UserDetailAgendaTab
				includeAgenda={includeAgenda}
				userId={user.user_id}
				canEdit={canEdit}
				agendaPanelClassName={layout.agendaPanelClassName}
				agendaLayout={layout.agendaLayout}
			/>

			<PersonDangerTabPanel
				includeDanger={includeDanger}
				isPeek={layout.isPeek}
				onDeleteClick={onDeleteClick}
				panelWidth={layout.panelWidth}
				panelClassName={layout.formPanelClassName}
				description="Onomkeerbare acties voor deze gebruiker"
				actionTitle="Gebruiker verwijderen"
				actionDescription="Verwijder deze gebruiker en alle bijbehorende gegevens permanent."
				actionLabel="Verwijder gebruiker"
			/>
		</PageTabs>
	);
}
