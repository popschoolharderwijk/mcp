import { supabase } from '@/integrations/supabase/client';
import { mapAgreementSortColumn } from '@/lib/agreements/agreementsTableColumns';
import { executePaginatedRpcLoad } from '@/lib/supabase/paginatedRpc';
import { buildBasePaginatedRpcParams, type PaginatedLoadOutcome } from '@/lib/supabase/paginatedRpcHelpers';
import type { AgreementTableRow, LessonFrequency, PaginatedAgreementRow } from '@/types/lesson-agreements';

interface ExecuteAgreementsPageLoadParams {
	authLoading: boolean;
	hasAccess: boolean;
	statusFilter: string | null;
	selectedLessonTypeId: string | null;
	debouncedSearchQuery: string;
	sortColumn: string | null;
	sortDirection: 'asc' | 'desc' | null;
	currentPage: number;
	rowsPerPage: number;
	studentUserId?: string | null;
	teacherUserId?: string | null;
	isCurrent?: () => boolean;
}

function resolveIsActiveFilter(statusFilter: string | null): boolean | undefined {
	if (statusFilter === 'active') return true;
	if (statusFilter === 'inactive') return false;
	return undefined;
}

function mapPaginatedAgreementToTableRow(row: PaginatedAgreementRow): AgreementTableRow {
	return {
		id: row.id,
		created_at: row.created_at,
		day_of_week: row.day_of_week,
		start_time: row.start_time,
		start_date: row.start_date,
		end_date: row.end_date,
		is_active: row.is_active,
		notes: row.notes,
		student_user_id: row.student_user_id,
		teacher_user_id: row.teacher_user_id,
		lesson_type_id: row.lesson_type_id,
		duration_minutes: row.duration_minutes,
		frequency: row.frequency as LessonFrequency,
		scheduled_class_id: row.scheduled_class_id,
		lesson_form_option_id: row.lesson_form_option_id,
		price_youth_cents: row.price_youth_cents,
		price_adult_cents: row.price_adult_cents,
		stripe_schedule_id: null,
		commitment_end: null,
		cancellation_requested_at: null,
		cancellation_effective_date: null,
		subscription_status: row.subscription_status ?? null,
		student: {
			first_name: row.student.first_name,
			last_name: row.student.last_name,
			avatar_url: row.student.avatar_url,
			email: row.student.email ?? '',
		},
		teacher: {
			first_name: row.teacher.first_name,
			last_name: row.teacher.last_name,
			avatar_url: row.teacher.avatar_url,
			email: row.teacher.email ?? '',
		},
		lesson_type: {
			id: row.lesson_type.id,
			name: row.lesson_type.name,
			icon: row.lesson_type.icon,
			color: row.lesson_type.color,
		},
	};
}

export async function executeAgreementsPageLoad(
	params: ExecuteAgreementsPageLoadParams,
): Promise<PaginatedLoadOutcome<AgreementTableRow>> {
	const base = buildBasePaginatedRpcParams({
		currentPage: params.currentPage,
		rowsPerPage: params.rowsPerPage,
		search: params.debouncedSearchQuery,
		sortColumn: mapAgreementSortColumn(params.sortColumn),
		sortDirection: params.sortDirection,
		defaultSortDirection: 'desc',
	});

	return executePaginatedRpcLoad<PaginatedAgreementRow, AgreementTableRow>({
		authLoading: params.authLoading,
		hasAccess: params.hasAccess,
		errorToast: 'Fout bij laden overeenkomsten',
		logLabel: 'agreements',
		isCurrent: params.isCurrent,
		invoke: () =>
			supabase.rpc('get_lesson_agreements_paginated', {
				...base,
				p_lesson_type_id: params.selectedLessonTypeId ?? undefined,
				p_is_active: resolveIsActiveFilter(params.statusFilter),
				p_student_user_id: params.studentUserId ?? undefined,
				p_teacher_user_id: params.teacherUserId ?? undefined,
			}),
		mapRow: mapPaginatedAgreementToTableRow,
	});
}
