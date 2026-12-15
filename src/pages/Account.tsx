import type { NavigateFunction } from 'react-router-dom';
import { useNavigate } from 'react-router-dom';
import { ProfileAddressSection } from '@/components/profile/ProfileAddressSection';
import { ProfilePersonalSection } from '@/components/profile/ProfilePersonalSection';
import { StudentParentSection } from '@/components/students/StudentParentSection';
import { useTheme } from '@/components/ThemeProvider';
import { PageHeader } from '@/components/ui/page-header';
import { PageSkeleton } from '@/components/ui/page-skeleton';
import { PageTabs, PageTabsContent } from '@/components/ui/page-tabs';
import { type AccountTab, navigateToAccountTab, useAccountPage } from '@/hooks/useAccountPage';
import {
	buildAccountTabItems,
	isAccountTab,
	resolveAccountTabRedirect,
} from '@/lib/account/accountPageControllerHelpers';
import { AccountAppearanceTab, AccountDangerTab, AccountDeleteDialog, AccountSecurityTab } from '@/pages/AccountTabs';

interface AccountProps {
	defaultTab?: AccountTab;
}

function AccountLoadedPage(params: {
	userId: string;
	userEmail: string | undefined;
	defaultTab: AccountTab;
	hasStudentRecord: boolean;
	theme: ReturnType<typeof useTheme>['theme'];
	setTheme: ReturnType<typeof useTheme>['setTheme'];
	navigate: NavigateFunction;
	deleteDialogOpen: boolean;
	setDeleteDialogOpen: (open: boolean) => void;
	deleteConfirmEmail: string;
	setDeleteConfirmEmail: (email: string) => void;
	deleting: boolean;
	handleDeleteAccount: () => void | Promise<void>;
	closeDeleteDialog: () => void;
}) {
	const activeTab = resolveAccountTabRedirect(params.defaultTab, params.hasStudentRecord) ?? params.defaultTab;

	return (
		<div className="space-y-6">
			<PageHeader title="Mijn account" subtitle="Beheer je gegevens, voorkeuren en accountinstellingen" />

			<PageTabs
				value={activeTab}
				onValueChange={(value) => {
					if (isAccountTab(value)) {
						navigateToAccountTab(params.navigate, value);
					}
				}}
				isTabId={isAccountTab}
				items={buildAccountTabItems(params.hasStudentRecord)}
				keepAlive
			>
				<PageTabsContent value="personal" panelWidth="1/2">
					<ProfilePersonalSection
						userId={params.userId}
						canEdit
						canEditDateOfBirth={!params.hasStudentRecord}
						emailAsMailto={false}
						idPrefix="account-personal"
					/>
				</PageTabsContent>

				<PageTabsContent value="address" panelWidth="1/2">
					<ProfileAddressSection userId={params.userId} canEdit idPrefix="account-address" />
				</PageTabsContent>

				{params.hasStudentRecord ? (
					<PageTabsContent value="parent" panelWidth="1/2">
						<StudentParentSection userId={params.userId} canEdit idPrefix="account-parent" />
					</PageTabsContent>
				) : null}

				<PageTabsContent value="appearance" panelWidth="1/2">
					<AccountAppearanceTab theme={params.theme} onThemeChange={params.setTheme} />
				</PageTabsContent>

				<PageTabsContent value="security" panelWidth="1/2">
					<AccountSecurityTab />
				</PageTabsContent>

				<PageTabsContent value="danger" panelWidth="1/2">
					<AccountDangerTab
						deleting={params.deleting}
						onDeleteClick={() => params.setDeleteDialogOpen(true)}
					/>
				</PageTabsContent>
			</PageTabs>

			<AccountDeleteDialog
				open={params.deleteDialogOpen}
				userEmail={params.userEmail}
				deleteConfirmEmail={params.deleteConfirmEmail}
				deleting={params.deleting}
				onOpenChange={params.setDeleteDialogOpen}
				onConfirmEmailChange={params.setDeleteConfirmEmail}
				onCancel={params.closeDeleteDialog}
				onConfirm={() => void params.handleDeleteAccount()}
			/>
		</div>
	);
}

export default function Account({ defaultTab = 'personal' }: AccountProps) {
	const { theme, setTheme } = useTheme();
	const navigate = useNavigate();
	const page = useAccountPage(navigate, defaultTab);

	if (page.loading || !page.user) {
		return <PageSkeleton variant="header-and-tabs" />;
	}

	return (
		<AccountLoadedPage
			userId={page.user.id}
			userEmail={page.user.email}
			defaultTab={defaultTab}
			hasStudentRecord={page.hasStudentRecord}
			theme={theme}
			setTheme={setTheme}
			navigate={navigate}
			deleteDialogOpen={page.deleteDialogOpen}
			setDeleteDialogOpen={page.setDeleteDialogOpen}
			deleteConfirmEmail={page.deleteConfirmEmail}
			setDeleteConfirmEmail={page.setDeleteConfirmEmail}
			deleting={page.deleting}
			handleDeleteAccount={page.handleDeleteAccount}
			closeDeleteDialog={page.closeDeleteDialog}
		/>
	);
}
