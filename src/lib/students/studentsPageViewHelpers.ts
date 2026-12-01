import type { StudentWithAgreements } from '@/types/students';

export function applyInitialStudentsSearchParam(
	searchParams: URLSearchParams,
	handleSearchChange: (query: string) => void,
): URLSearchParams | null {
	const query = searchParams.get('search');
	if (!query) return null;

	handleSearchChange(query);
	const nextParams = new URLSearchParams(searchParams);
	nextParams.delete('search');
	return nextParams;
}

interface StudentsRowActions {
	onEdit?: (student: StudentWithAgreements) => void;
}

export function buildStudentsRowActions(
	isPrivileged: boolean,
	onEdit: (student: StudentWithAgreements) => void,
): StudentsRowActions {
	if (!isPrivileged) return {};
	return { onEdit };
}
