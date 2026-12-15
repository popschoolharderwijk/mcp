import {
	buildCreateStudentPayload,
	resolveCreateStudentInvokeResult,
	type StudentSubmitResult,
} from '@/components/students/studentFormPersistenceHelpers';
import type { StudentFormMode, StudentFormState } from '@/components/students/studentFormTypes';
import { supabase } from '@/integrations/supabase/client';
import { getInvokeErrorMessage } from '@/lib/auth/invokeError';

export async function createStudentRecord(
	form: StudentFormState,
	mode: StudentFormMode,
	selectedUserId: string | null,
): Promise<StudentSubmitResult> {
	const { data, error: invokeError } = await supabase.functions.invoke('create-student', {
		body: buildCreateStudentPayload(form, mode, selectedUserId),
	});

	if (invokeError) {
		const description = await getInvokeErrorMessage(invokeError);
		return { ok: false, title: 'Fout bij aanmaken leerling', description };
	}

	return resolveCreateStudentInvokeResult(data);
}
