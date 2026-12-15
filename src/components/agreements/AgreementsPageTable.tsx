import type { NavigateFunction } from 'react-router-dom';
import { AgreementsDataTable, type AgreementsDataTableProps } from '@/components/agreements/AgreementsDataTable';
import { AgreementsPageCreateButton } from '@/components/agreements/AgreementsPageCreateButton';
import { NavPageShell } from '@/components/ui/nav-page-shell';

interface AgreementsPageTableProps extends AgreementsDataTableProps {
	navigate: NavigateFunction;
	canCreate: boolean;
	description: string;
}

export function AgreementsPageTable({ navigate, canCreate, description, ...tableProps }: AgreementsPageTableProps) {
	return (
		<NavPageShell
			item="agreements"
			description={description}
			actions={canCreate ? <AgreementsPageCreateButton navigate={navigate} /> : undefined}
		>
			<AgreementsDataTable {...tableProps} />
		</NavPageShell>
	);
}
