import { DangerZoneCard } from '@/components/ui/danger-zone-card';
import { PageTabsContent } from '@/components/ui/page-tabs';
import { resolveShowPersonDangerTab } from '@/lib/profile/personDetailTabsHelpers';

interface PersonDangerTabPanelProps {
	includeDanger: boolean;
	isPeek: boolean;
	onDeleteClick?: () => void;
	panelWidth: 'full' | '1/2';
	panelClassName?: string;
	description: string;
	actionTitle: string;
	actionDescription: string;
	actionLabel: string;
}

export function PersonDangerTabPanel({
	includeDanger,
	isPeek,
	onDeleteClick,
	panelWidth,
	panelClassName,
	description,
	actionTitle,
	actionDescription,
	actionLabel,
}: PersonDangerTabPanelProps) {
	if (!resolveShowPersonDangerTab(includeDanger, isPeek, onDeleteClick)) return null;

	return (
		<PageTabsContent value="danger" panelWidth={panelWidth} className={panelClassName}>
			<DangerZoneCard
				description={description}
				actions={[
					{
						title: actionTitle,
						description: actionDescription,
						label: actionLabel,
						onAction: onDeleteClick,
					},
				]}
			/>
		</PageTabsContent>
	);
}
