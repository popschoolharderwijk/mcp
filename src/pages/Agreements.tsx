import { Navigate, useNavigate } from 'react-router-dom';
import { AgreementsPageTable } from '@/components/agreements/AgreementsPageTable';
import { useActiveLessonTypes } from '@/hooks/useActiveLessonTypes';
import { useAgreementsPageController } from '@/hooks/useAgreementsPageController';
import { useAuth } from '@/hooks/useAuth';
import { listPageTableControlProps, useListPageTableState } from '@/hooks/useListPageTableState';
import {
	buildAgreementColumns,
	resolveAgreementsPageDescription,
	resolveAgreementsPageOmittedPersonColumns,
} from '@/lib/agreements/agreementsTableColumns';

export default function Agreements() {
	const navigate = useNavigate();
	const { user, isPrivileged, isTeacher, teacherUserId, isLoading: authLoading } = useAuth();
	const hasAccess = Boolean(user);
	const { lessonTypes } = useActiveLessonTypes(hasAccess);
	const tableState = useListPageTableState({
		storageKey: 'agreements',
		initialSortColumn: 'created_at',
		initialSortDirection: 'desc',
		lessonTypes,
	});

	const { agreements, onEdit } = useAgreementsPageController({
		authLoading,
		hasAccess,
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
	});

	if (!authLoading && !hasAccess) {
		return <Navigate to="/" replace />;
	}

	const columns = buildAgreementColumns(
		resolveAgreementsPageOmittedPersonColumns({
			isPrivileged,
			isTeacher,
			userId: user?.id,
			teacherUserId,
		}),
	);

	return (
		<div>
			<AgreementsPageTable
				navigate={navigate}
				canCreate={isPrivileged}
				description={resolveAgreementsPageDescription({ isPrivileged, isTeacher })}
				agreements={agreements}
				columns={columns}
				{...listPageTableControlProps(tableState)}
				onEdit={onEdit}
			/>
		</div>
	);
}
