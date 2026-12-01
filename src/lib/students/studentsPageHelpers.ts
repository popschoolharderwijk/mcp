import { getInvokeErrorMessage } from '@/lib/auth/invokeError';

export async function deleteStudentUser(
	userId: string,
	options: { isSiteAdmin?: boolean } = {},
): Promise<{ error: string | null }> {
	const { supabase } = await import('@/integrations/supabase/client');
	const { data, error: userDeleteError } = await supabase.functions.invoke('delete-user', {
		body: { userId },
	});
	if (userDeleteError) {
		console.error('Error deleting user:', userDeleteError);
		return {
			error: await getInvokeErrorMessage(userDeleteError, { isSiteAdmin: options.isSiteAdmin }),
		};
	}
	if (data && typeof data === 'object' && 'error' in data && typeof data.error === 'string' && data.error) {
		return { error: data.error };
	}
	return { error: null };
}

export function formatAgreementCount(count: number): string {
	return `${count} lesovereenkomst${count === 1 ? '' : 'en'}`;
}

export function formatSignupRequestCount(count: number): string {
	return `${count} ${count === 1 ? 'aanmelding' : 'aanmeldingen'}`;
}

export function formatAgreementListCount(count: number): string {
	return `${count} ${count === 1 ? 'overeenkomst' : 'overeenkomsten'}`;
}
