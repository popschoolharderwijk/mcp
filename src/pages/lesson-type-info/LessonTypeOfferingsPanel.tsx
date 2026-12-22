import { LuPlus } from 'react-icons/lu';
import { ActiveStatusIndicator } from '@/components/ui/active-status-indicator';
import { Button } from '@/components/ui/button';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { PageShell } from '@/components/ui/page-shell';
import {
	formatOfferingAgeRange,
	formatOfferingPaymentMode,
	formatOfferingPlaceCount,
	formatOfferingPlanning,
	formatOfferingSignupPolicy,
} from '@/lib/lesson-types/offeringDisplayHelpers';
import type { OfferingRow } from '@/types/lesson-agreements';

interface LessonTypeOfferingsPanelProps {
	offerings: OfferingRow[];
	canManageOfferings: boolean;
	onAddOffering: () => void;
	onEditOffering: (offering: OfferingRow) => void;
	onOpenOptions: (offering: OfferingRow) => void;
}

const OFFERING_COLUMNS: DataTableColumn<OfferingRow>[] = [
	{
		key: 'name',
		label: 'Naam',
		className: 'w-[38%]',
		sortable: true,
		sortValue: (offering) => offering.name.toLowerCase(),
		render: (offering) => (
			<div className="min-w-0">
				<p className="font-medium">{offering.name}</p>
				<p className="text-xs text-muted-foreground whitespace-nowrap">
					{formatOfferingPaymentMode(offering.payment_mode)}
					{' · '}
					{formatOfferingPlaceCount(offering.min_participants, offering.max_participants)}
					{' · '}
					{formatOfferingPlanning(offering.event_mode, offering.series_lesson_count)}
				</p>
			</div>
		),
	},
	{
		key: 'signup_policy',
		label: 'Aanmelden',
		sortable: true,
		className: 'w-[22%] whitespace-nowrap',
		sortValue: (offering) => offering.signup_policy,
		render: (offering) => formatOfferingSignupPolicy(offering.signup_policy),
	},
	{
		key: 'age',
		label: 'Leeftijd',
		sortable: true,
		className: 'w-[18%] whitespace-nowrap',
		sortValue: (offering) => offering.min_age ?? -1,
		render: (offering) => formatOfferingAgeRange(offering.min_age, offering.max_age),
	},
	{
		key: 'status',
		label: 'Status',
		sortable: true,
		className: 'w-[12%] whitespace-nowrap',
		sortValue: (offering) => (offering.is_active ? 1 : 0),
		render: (offering) => <ActiveStatusIndicator active={offering.is_active} />,
	},
];

export function LessonTypeOfferingsPanel({
	offerings,
	canManageOfferings,
	onAddOffering,
	onEditOffering,
	onOpenOptions,
}: LessonTypeOfferingsPanelProps) {
	return (
		<PageShell
			title="Aanbod"
			description="Wat je van dit vak verkoopt: plaatsen, betaling, planning en inschrijving. 1-op-1, duo of groep volgt uit het maximum aantal plaatsen."
			actions={
				canManageOfferings ? (
					<Button type="button" onClick={onAddOffering}>
						<LuPlus className="mr-1 h-4 w-4" />
						Aanbod toevoegen
					</Button>
				) : undefined
			}
		>
			<DataTable<OfferingRow>
				data={offerings}
				columns={OFFERING_COLUMNS}
				getRowKey={(offering) => offering.id}
				emptyMessage="Nog geen aanbod. Voeg een aanbod toe om lesopties te kunnen instellen."
				paginated={false}
				initialSortColumn="name"
				initialSortDirection="asc"
				rowActions={{
					onEdit: canManageOfferings ? onEditOffering : undefined,
					render: (offering) => (
						<Button
							type="button"
							variant="ghost"
							size="sm"
							onClick={(event) => {
								event.stopPropagation();
								onOpenOptions(offering);
							}}
						>
							Lesopties
						</Button>
					),
					widthClassName: 'w-[7.5rem]',
				}}
				compactRows
				tableClassName="min-w-[44rem]"
			/>
		</PageShell>
	);
}
