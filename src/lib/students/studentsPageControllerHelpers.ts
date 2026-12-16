import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { deleteStudentUser } from '@/lib/students/studentsPageHelpers';
import { mapStudentSortColumn } from '@/lib/students/studentsTableColumns';
import { executePaginatedRpcLoad } from '@/lib/supabase/paginatedRpc';
import { buildBasePaginatedRpcParams, type PaginatedLoadOutcome } from '@/lib/supabase/paginatedRpcHelpers';
import {
	flattenStudentWithAgreements,
	type StudentWithAgreements,
	type StudentWithAgreementsRaw,
} from '@/types/students';

interface ExecuteStudentsPageLoadParams {
	authLoading: boolean;
	hasAccess: boolean;
	limit: number;
	offset: number;
	search: string;
	statusFilter: 'active' | 'inactive' | 'all' | null;
	lessonTypeId: string | null;
	sortColumn: string | null;
	sortDirection: 'asc' | 'desc' | null;
	isCurrent?: () => boolean;
}

export async function executeStudentsPageLoad(
	params: ExecuteStudentsPageLoadParams,
): Promise<PaginatedLoadOutcome<StudentWithAgreements>> {
	const base = buildBasePaginatedRpcParams({
		limit: params.limit,
		offset: params.offset,
		search: params.search,
		sortColumn: mapStudentSortColumn(params.sortColumn),
		sortDirection: params.sortDirection,
		defaultSortDirection: 'asc',
	});

	return executePaginatedRpcLoad<StudentWithAgreementsRaw, StudentWithAgreements>({
		authLoading: params.authLoading,
		hasAccess: params.hasAccess,
		errorToast: 'Fout bij laden leerlingen',
		logLabel: 'students',
		isCurrent: params.isCurrent,
		invoke: () =>
			supabase.rpc('get_students_paginated', {
				...base,
				p_status: params.statusFilter ?? undefined,
				p_lesson_type_id: params.lessonTypeId ?? undefined,
				p_include_agreements: true,
			}),
		mapRow: flattenStudentWithAgreements,
	});
}

type StudentAction = { kind: 'confirm-delete' };

interface StudentPageControllerSetters {
	setDeleteDialog: (value: { open: boolean; student: StudentWithAgreements } | null) => void;
	loadStudents: () => void;
}

export async function runStudentPageAction(
	action: StudentAction,
	deleteDialog: { open: boolean; student: StudentWithAgreements } | null,
	setters: StudentPageControllerSetters,
	options: { isSiteAdmin?: boolean } = {},
): Promise<void> {
	if (action.kind !== 'confirm-delete' || !deleteDialog?.student) {
		return;
	}

	const student = deleteDialog.student;
	let error: string | null;
	try {
		({ error } = await deleteStudentUser(student.user_id, { isSiteAdmin: options.isSiteAdmin }));
	} catch (unexpectedError) {
		console.error('Error deleting student:', unexpectedError);
		toast.error('Fout bij verwijderen leerling', {
			description: 'Er is een netwerkfout opgetreden. Probeer het later opnieuw.',
		});
		throw unexpectedError;
	}
	if (error) {
		toast.error('Fout bij verwijderen leerling', { description: error });
		throw new Error(error);
	}
	toast.success('Leerling en gebruiker verwijderd');
	setters.setDeleteDialog(null);
	setters.loadStudents();
}
