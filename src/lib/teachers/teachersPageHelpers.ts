import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { getDisplayName } from '@/lib/display-name';
import { buildBasePaginatedRpcParams } from '@/lib/supabase/paginatedRpcHelpers';
import { mapTeachersSortColumn } from '@/lib/teachers/teacherFormDialogHelpers';
import type { Teacher } from '@/types/teachers';

export interface FetchTeachersPaginatedParams {
	limit: number;
	offset: number;
	search: string | null;
	status: string;
	lessonTypeId: string | null;
	sortColumn: string | null;
	sortDirection: string | null;
}

export function buildTeachersPaginatedRpcParams(params: FetchTeachersPaginatedParams) {
	const base = buildBasePaginatedRpcParams({
		limit: params.limit,
		offset: params.offset,
		search: params.search,
		sortColumn: mapTeachersSortColumn(params.sortColumn),
		sortDirection: params.sortDirection,
		defaultSortDirection: 'asc',
	});
	return {
		...base,
		p_status: params.status,
		p_lesson_type_id: params.lessonTypeId ?? undefined,
	};
}

export async function deleteTeacher(teacher: Teacher): Promise<void> {
	const { error } = await supabase.from('teachers').delete().eq('user_id', teacher.user_id);
	if (error) {
		console.error('Error deleting teacher:', error);
		toast.error('Fout bij verwijderen docent', { description: error.message });
		throw new Error(error.message);
	}

	toast.success('Docent verwijderd', {
		description: `${getDisplayName(teacher)} is verwijderd.`,
	});
}
