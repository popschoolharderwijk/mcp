import { LuPlus } from 'react-icons/lu';
import type { NavigateFunction } from 'react-router-dom';
import { Button } from '@/components/ui/button';

function buildAgreementsNewPath(studentUserId?: string | null): string {
	if (!studentUserId) return '/agreements/new';
	return `/agreements/new?studentUserId=${encodeURIComponent(studentUserId)}`;
}

export function AgreementsPageCreateButton({
	navigate,
	studentUserId,
}: {
	navigate: NavigateFunction;
	studentUserId?: string | null;
}) {
	return (
		<Button onClick={() => navigate(buildAgreementsNewPath(studentUserId))}>
			<LuPlus className="mr-2 h-4 w-4" />
			Overeenkomst toevoegen
		</Button>
	);
}
