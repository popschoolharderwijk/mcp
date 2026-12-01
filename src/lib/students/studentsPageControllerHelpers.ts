import { toast } from 'sonner';
import type { SignupRequestDetail } from '@/components/students/SignupRequestDialog';
import { supabase } from '@/integrations/supabase/client';
import { fetchSignupRequestsByEmails } from '@/lib/signup-requests/signupRequestMappers';
import { deleteStudentUser } from '@/lib/students/studentsPageHelpers';
import { mapStudentSortColumn } from '@/lib/students/studentsTableColumns';
import {
	flattenStudentWithAgreements,
	type PaginatedStudentsResponseRaw,
	type StudentWithAgreements,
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
}

function buildStudentsPageLoadRpcParams(params: ExecuteStudentsPageLoadParams) {
	return {
		p_limit: params.limit,
		p_offset: params.offset,
		p_search: params.search ? params.search : undefined,
		p_status: params.statusFilter ?? undefined,
		p_lesson_type_id: params.lessonTypeId ?? undefined,
		p_sort_column: mapStudentSortColumn(params.sortColumn),
		p_sort_direction: params.sortDirection || 'asc',
		p_include_agreements: false,
	};
}

type StudentsPageLoadOutcome =
	| { kind: 'skipped' }
	| {
			kind: 'success';
			students: StudentWithAgreements[];
			totalCount: number;
			requestsByEmail: Map<string, SignupRequestDetail[]>;
	  }
	| { kind: 'error' };

export async function executeStudentsPageLoad(params: ExecuteStudentsPageLoadParams): Promise<StudentsPageLoadOutcome> {
	if (params.authLoading || !params.hasAccess) {
		return { kind: 'skipped' };
	}

	try {
		const { data, error } = await supabase.rpc('get_students_paginated', buildStudentsPageLoadRpcParams(params));

		if (error) {
			console.error('Error loading students:', error);
			toast.error('Fout bij laden leerlingen');
			return { kind: 'error' };
		}

		const result = data as unknown as PaginatedStudentsResponseRaw;
		const students = (result.data ?? []).map(flattenStudentWithAgreements);
		const emails = students.map((student) => student.email).filter((email): email is string => Boolean(email));
		const requestsByEmail = await fetchSignupRequestsByEmails(emails);

		return {
			kind: 'success',
			students,
			totalCount: result.total_count ?? 0,
			requestsByEmail,
		};
	} catch (loadError) {
		console.error('Error loading students:', loadError);
		toast.error('Fout bij laden leerlingen');
		return { kind: 'error' };
	}
}

export function applyStudentsPageLoadOutcome(
	outcome: StudentsPageLoadOutcome,
	setStudents: (students: StudentWithAgreements[]) => void,
	setTotalCount: (count: number) => void,
	setRequestsByEmail: (requests: Map<string, SignupRequestDetail[]>) => void,
): boolean {
	if (outcome.kind === 'success') {
		setStudents(outcome.students);
		setTotalCount(outcome.totalCount);
		setRequestsByEmail(outcome.requestsByEmail);
	}
	return outcome.kind !== 'skipped';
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
