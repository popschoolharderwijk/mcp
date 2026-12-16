import { useCallback, useEffect, useRef, useState } from 'react';
import type { NavigateFunction } from 'react-router-dom';
import { executeAgreementsPageLoad } from '@/lib/agreements/agreementsPageLoadHelpers';
import { runGuardedPaginatedPageLoad } from '@/lib/supabase/paginatedRpcHelpers';
import type { AgreementTableRow } from '@/types/lesson-agreements';

interface UseAgreementsPageControllerParams {
	authLoading: boolean;
	hasAccess: boolean;
	navigate: NavigateFunction;
	statusFilter: string | null;
	selectedLessonTypeId: string | null;
	debouncedSearchQuery: string;
	sortColumn: string | null;
	sortDirection: 'asc' | 'desc' | null;
	currentPage: number;
	rowsPerPage: number;
	setLoading: (loading: boolean) => void;
	setTotalCount: (count: number) => void;
	studentUserId?: string | null;
	teacherUserId?: string | null;
}

export function useAgreementsPageController(params: UseAgreementsPageControllerParams) {
	const {
		authLoading,
		hasAccess,
		navigate,
		statusFilter,
		selectedLessonTypeId,
		debouncedSearchQuery,
		sortColumn,
		sortDirection,
		currentPage,
		rowsPerPage,
		setLoading,
		setTotalCount,
		studentUserId,
		teacherUserId,
	} = params;
	const [agreements, setAgreements] = useState<AgreementTableRow[]>([]);
	const loadSeqRef = useRef(0);

	const loadAgreements = useCallback(async () => {
		await runGuardedPaginatedPageLoad({
			loadSeqRef,
			setLoading,
			setRows: setAgreements,
			setTotalCount,
			execute: (isCurrent) =>
				executeAgreementsPageLoad({
					authLoading,
					hasAccess,
					statusFilter,
					selectedLessonTypeId,
					debouncedSearchQuery,
					sortColumn,
					sortDirection,
					currentPage,
					rowsPerPage,
					studentUserId,
					teacherUserId,
					isCurrent,
				}),
		});
	}, [
		authLoading,
		hasAccess,
		statusFilter,
		selectedLessonTypeId,
		debouncedSearchQuery,
		sortColumn,
		sortDirection,
		currentPage,
		rowsPerPage,
		studentUserId,
		teacherUserId,
		setLoading,
		setTotalCount,
	]);

	useEffect(() => {
		void loadAgreements();
	}, [loadAgreements]);

	const onEdit = (agreement: AgreementTableRow) => {
		navigate(`/agreements/${agreement.id}`);
	};

	return {
		agreements,
		loadAgreements,
		onEdit,
	};
}
