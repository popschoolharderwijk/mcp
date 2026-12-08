import { useCallback, useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { ReportsTeacherFilter } from '@/components/reports/ReportsTeacherFilter';
import { AvailabilityDayGrid } from '@/components/teachers/AvailabilityDayGrid';
import { TeachersPageCreateButton, TeachersPageDialogs } from '@/components/teachers/TeachersPageDialogs';
import { DataTable } from '@/components/ui/data-table';
import { NavPageShell } from '@/components/ui/nav-page-shell';
import { PageSkeleton } from '@/components/ui/page-skeleton';
import { PageTabs, PageTabsContent } from '@/components/ui/page-tabs';
import { useActiveLessonTypes } from '@/hooks/useActiveLessonTypes';
import { useAuth } from '@/hooks/useAuth';
import { useListPageTableState } from '@/hooks/useListPageTableState';
import { useTeachersPageController } from '@/hooks/useTeachersPageController';
import type { Tables } from '@/integrations/supabase/types';
import { DAY_NAMES } from '@/lib/date/day-index';
import {
	applyTeacherAvailabilityLoadOutcome,
	getTeacherAvailabilityOverviewName,
	loadTeacherAvailabilityOverview,
	type TeacherAvailabilityOverviewTeacher,
} from '@/lib/teachers/loadTeacherAvailabilityOverview';
import {
	filterTeacherAvailability,
	findTeacherForAvailabilitySlot,
	groupAvailabilityByDay,
	shouldShowTeacherNameOnAvailabilitySlot,
} from '@/lib/teachers/teacherAvailabilityPageHelpers';
import { shouldShowTeachersPage } from '@/lib/teachers/teachersPageShellHelpers';
import {
	isTeachersTabId,
	parseTeachersTabFromPath,
	resolveTeachersPageAccess,
	resolveTeachersTabRoute,
	TEACHERS_TAB_ITEMS,
	type TeachersTabId,
} from '@/lib/teachers/teachersTabsHelpers';
import { formatTime } from '@/lib/time/time-format';

type Availability = Tables<'teacher_availability'>;

function TeachersAvailabilityPanel() {
	const { isPrivileged, isLoading: authLoading } = useAuth();
	const [teachers, setTeachers] = useState<TeacherAvailabilityOverviewTeacher[]>([]);
	const [availability, setAvailability] = useState<Availability[]>([]);
	const [loading, setLoading] = useState(true);
	const [selectedTeacherUserId, setSelectedTeacherUserId] = useState<string | 'all'>('all');

	const hasAccess = isPrivileged;

	const loadData = useCallback(async () => {
		if (!hasAccess) return;

		setLoading(true);
		const outcome = applyTeacherAvailabilityLoadOutcome(await loadTeacherAvailabilityOverview());
		if (outcome.kind === 'error') {
			toast.error(outcome.message);
			setLoading(false);
			return;
		}

		setTeachers(outcome.data.teachers);
		setAvailability(outcome.data.availability);
		setLoading(false);
	}, [hasAccess]);

	useEffect(() => {
		if (!authLoading) {
			void loadData();
		}
	}, [authLoading, loadData]);

	const filteredAvailability = filterTeacherAvailability(availability, selectedTeacherUserId);
	const availabilityByDay = groupAvailabilityByDay(filteredAvailability);
	const showTeacherName = shouldShowTeacherNameOnAvailabilitySlot(selectedTeacherUserId);

	if (loading || authLoading) {
		return <PageSkeleton variant="header-and-cards" showHeader={false} />;
	}

	return (
		<div className="space-y-6">
			<ReportsTeacherFilter
				selectedTeacherUserId={selectedTeacherUserId}
				onTeacherChange={setSelectedTeacherUserId}
			/>

			<AvailabilityDayGrid
				dayNames={DAY_NAMES}
				availabilityByDay={availabilityByDay}
				renderSlot={(avail) => {
					const teacher = findTeacherForAvailabilitySlot(teachers, avail.teacher_user_id);
					return (
						<div key={avail.id} className="rounded-md border bg-muted/50 p-2 text-sm">
							<div className="font-medium">
								{formatTime(avail.start_time)} - {formatTime(avail.end_time)}
							</div>
							{showTeacherName && teacher && (
								<div className="text-xs text-muted-foreground">
									{getTeacherAvailabilityOverviewName(teacher)}
								</div>
							)}
						</div>
					);
				}}
			/>
		</div>
	);
}

function TeachersTabbedPage({
	activeTab,
	authLoading,
	canManageTeachers,
}: {
	activeTab: TeachersTabId;
	authLoading: boolean;
	canManageTeachers: boolean;
}) {
	const navigate = useNavigate();
	const { lessonTypes } = useActiveLessonTypes(canManageTeachers);
	const {
		loading,
		setLoading,
		totalCount,
		setTotalCount,
		searchQuery,
		debouncedSearchQuery,
		handleSearchChange,
		currentPage,
		rowsPerPage,
		handlePageChange,
		handleRowsPerPageChange,
		sortColumn,
		sortDirection,
		handleSortChange,
		statusFilter,
		selectedLessonTypeId,
		quickFilterGroups,
	} = useListPageTableState({
		storageKey: 'teachers',
		initialSortColumn: 'teacher',
		initialSortDirection: 'asc',
		lessonTypes,
	});

	const controller = useTeachersPageController({
		authLoading,
		hasAccess: canManageTeachers,
		navigate,
		currentPage,
		rowsPerPage,
		debouncedSearchQuery,
		statusFilter,
		selectedLessonTypeId,
		sortColumn,
		sortDirection,
		setLoading,
		setTotalCount,
	});

	return (
		<div>
			<NavPageShell item="teachers">
				<PageTabs
					value={activeTab}
					onValueChange={(tab) => navigate(resolveTeachersTabRoute(tab))}
					isTabId={isTeachersTabId}
					items={TEACHERS_TAB_ITEMS}
					actions={
						activeTab === 'overview' ? (
							<TeachersPageCreateButton onCreate={controller.handleCreate} />
						) : undefined
					}
				>
					<PageTabsContent value="overview">
						<DataTable
							data={controller.teachers}
							columns={controller.columns}
							searchQuery={searchQuery}
							onSearchChange={handleSearchChange}
							loading={loading}
							getRowKey={(t) => t.user_id}
							emptyMessage="Geen docenten gevonden"
							tableClassName="min-w-[56rem]"
							quickFilter={quickFilterGroups}
							serverPagination={{
								totalCount,
								currentPage,
								rowsPerPage,
								onPageChange: handlePageChange,
								onRowsPerPageChange: handleRowsPerPageChange,
							}}
							initialSortColumn={sortColumn || undefined}
							initialSortDirection={sortDirection || undefined}
							onSortChange={handleSortChange}
							rowActions={{
								onEdit: controller.handleEdit,
							}}
						/>
					</PageTabsContent>
					<PageTabsContent value="availability">
						<TeachersAvailabilityPanel />
					</PageTabsContent>
				</PageTabs>
			</NavPageShell>

			<TeachersPageDialogs
				teacherFormDialog={controller.teacherFormDialog}
				setTeacherFormDialog={controller.setTeacherFormDialog}
				loadTeachers={controller.loadTeachers}
				navigate={navigate}
			/>
		</div>
	);
}

export default function Teachers() {
	const { isAdmin, isSiteAdmin, isPrivileged, isLoading: authLoading } = useAuth();
	const location = useLocation();
	const activeTab = parseTeachersTabFromPath(location.pathname);
	const canManageTeachers = shouldShowTeachersPage(isAdmin, isSiteAdmin);
	const access = resolveTeachersPageAccess(authLoading, canManageTeachers, isPrivileged, activeTab);

	if (access.kind === 'auth-loading') {
		return <PageSkeleton variant="header-and-tabs" />;
	}

	if (access.kind === 'forbidden') {
		return <Navigate to="/" replace />;
	}

	if (!access.showTabs) {
		return (
			<NavPageShell item="availability">
				<TeachersAvailabilityPanel />
			</NavPageShell>
		);
	}

	return <TeachersTabbedPage activeTab={activeTab} authLoading={authLoading} canManageTeachers={canManageTeachers} />;
}
