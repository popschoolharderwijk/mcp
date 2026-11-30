import { AgendaView } from '@/components/agenda/AgendaView';
import { ProfileAddressSection } from '@/components/profile/ProfileAddressSection';
import { PageTabs, PageTabsContent } from '@/components/ui/page-tabs';
import { UserProfileSection } from '@/components/users/UserProfileSection';
import {
	buildPersonDetailTabItems,
	isPersonDetailTabId,
	type PersonDetailTabId,
	type PersonDetailTabsVariant,
	resolvePersonDetailTabsLayout,
} from '@/lib/profile/personDetailTabsHelpers';
import { profileAddressFieldsFromRow } from '@/lib/profile/profileAddressSectionHelpers';
import type { UserDetailUser } from '@/lib/users/userDetailPageHelpers';

interface UserDetailTabsProps {
	user: UserDetailUser;
	includeAgenda: boolean;
	activeTab: PersonDetailTabId;
	onTabChange: (tab: PersonDetailTabId) => void;
	onUpdate: () => void;
	canEdit?: boolean;
	/** Full page uses page agenda height; peek fits the dialog. */
	variant?: PersonDetailTabsVariant;
}

export function UserDetailTabs({
	user,
	includeAgenda,
	activeTab,
	onTabChange,
	onUpdate,
	canEdit = true,
	variant = 'full',
}: UserDetailTabsProps) {
	const layout = resolvePersonDetailTabsLayout(variant);

	return (
		<PageTabs
			value={activeTab}
			onValueChange={onTabChange}
			isTabId={isPersonDetailTabId}
			items={buildPersonDetailTabItems({ includeAgenda })}
			className={layout.tabsClassName}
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

			{includeAgenda ? (
				<PageTabsContent value="agenda" className={layout.agendaPanelClassName}>
					<AgendaView userId={user.user_id} canEdit={canEdit} layout={layout.agendaLayout} />
				</PageTabsContent>
			) : null}
		</PageTabs>
	);
}
