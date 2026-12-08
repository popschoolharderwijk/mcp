import { useNavigate } from 'react-router-dom';
import { AgreementsDataTable } from '@/components/agreements/AgreementsDataTable';
import { AgreementsPageCreateButton } from '@/components/agreements/AgreementsPageCreateButton';
import { useActiveLessonTypes } from '@/hooks/useActiveLessonTypes';
import { useAgreementsPageController } from '@/hooks/useAgreementsPageController';
import { useAuth } from '@/hooks/useAuth';
import { useListPageTableState } from '@/hooks/useListPageTableState';
import { buildAgreementColumns, resolveOmittedAgreementPersonColumns } from '@/lib/agreements/agreementsTableColumns';

interface ScopedAgreementsTableProps {
	studentUserId?: string;
	teacherUserId?: string;
	canMutate: boolean;
}

function resolveScopedAgreementsStorageKey(studentUserId?: string, teacherUserId?: string): string {
	if (studentUserId) return `student-agreements-${studentUserId}`;
	if (teacherUserId) return `teacher-agreements-${teacherUserId}`;
	return 'scoped-agreements';
}

export function ScopedAgreementsTable({ studentUserId, teacherUserId, canMutate }: ScopedAgreementsTableProps) {
	const navigate = useNavigate();
	const { isLoading: authLoading } = useAuth();
	const { lessonTypes } = useActiveLessonTypes(true);
	const tableState = useListPageTableState({
		storageKey: resolveScopedAgreementsStorageKey(studentUserId, teacherUserId),
		initialSortColumn: 'created_at',
		initialSortDirection: 'desc',
		lessonTypes,
	});

	const { agreements, onEdit } = useAgreementsPageController({
		authLoading,
		hasAccess: true,
		navigate,
		statusFilter: tableState.statusFilter,
		selectedLessonTypeId: tableState.selectedLessonTypeId,
		debouncedSearchQuery: tableState.debouncedSearchQuery,
		sortColumn: tableState.sortColumn,
		sortDirection: tableState.sortDirection,
		currentPage: tableState.currentPage,
		rowsPerPage: tableState.rowsPerPage,
		setLoading: tableState.setLoading,
		setTotalCount: tableState.setTotalCount,
		studentUserId,
		teacherUserId,
	});

	return (
		<div className="space-y-4">
			{canMutate && studentUserId ? (
				<div className="flex justify-end">
					<AgreementsPageCreateButton navigate={navigate} studentUserId={studentUserId} />
				</div>
			) : null}

			<AgreementsDataTable
				agreements={agreements}
				columns={buildAgreementColumns(resolveOmittedAgreementPersonColumns({ studentUserId, teacherUserId }))}
				searchQuery={tableState.searchQuery}
				onSearchChange={tableState.handleSearchChange}
				loading={tableState.loading}
				totalCount={tableState.totalCount}
				currentPage={tableState.currentPage}
				rowsPerPage={tableState.rowsPerPage}
				onPageChange={tableState.handlePageChange}
				onRowsPerPageChange={tableState.handleRowsPerPageChange}
				sortColumn={tableState.sortColumn}
				sortDirection={tableState.sortDirection}
				onSortChange={tableState.handleSortChange}
				quickFilterGroups={tableState.quickFilterGroups}
				onEdit={canMutate ? onEdit : undefined}
			/>
		</div>
	);
}
