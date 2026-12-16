import { supabase } from '@/integrations/supabase/client';
import { executePaginatedRpcLoad } from '@/lib/supabase/paginatedRpc';
import type { PaginatedLoadOutcome } from '@/lib/supabase/paginatedRpcHelpers';
import { buildTeachersPaginatedRpcParams, type FetchTeachersPaginatedParams } from '@/lib/teachers/teachersPageHelpers';
import {
	flattenTeacherWithLessonTypes,
	type TeacherWithLessonTypes,
	type TeacherWithLessonTypesRaw,
} from '@/types/teachers';

interface ExecuteTeachersPageLoadParams extends FetchTeachersPaginatedParams {
	hasAccess: boolean;
	isCurrent?: () => boolean;
}

export async function executeTeachersPageLoad(
	params: ExecuteTeachersPageLoadParams,
): Promise<PaginatedLoadOutcome<TeacherWithLessonTypes>> {
	return executePaginatedRpcLoad<TeacherWithLessonTypesRaw, TeacherWithLessonTypes>({
		hasAccess: params.hasAccess,
		errorToast: 'Fout bij laden docenten',
		logLabel: 'teachers',
		isCurrent: params.isCurrent,
		invoke: () => supabase.rpc('get_teachers_paginated', buildTeachersPaginatedRpcParams(params)),
		mapRow: flattenTeacherWithLessonTypes,
	});
}
