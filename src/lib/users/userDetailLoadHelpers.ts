import { supabase } from '@/integrations/supabase/client';
import { mapUserDetailQueriesToOutcome, type UserDetailLoadOutcome } from '@/lib/users/userDetailPageHelpers';

const USER_DETAIL_PROFILE_COLUMNS =
	'user_id, email, first_name, last_name, phone_number, avatar_url, date_of_birth, created_at, street_name, house_number, postal_code, city, country_code' as const;

export type { UserDetailLoadOutcome };

export interface LoadUserDetailResult {
	outcome: UserDetailLoadOutcome;
	toastDescription: string | null;
}

/** Toast-free user detail load for page and peek callers. */
export async function loadUserDetail(userId: string): Promise<LoadUserDetailResult> {
	const [profileResult, roleRowsResult] = await Promise.all([
		supabase.from('profiles').select(USER_DETAIL_PROFILE_COLUMNS).eq('user_id', userId).maybeSingle(),
		supabase.from('user_roles').select('role').eq('user_id', userId).limit(1),
	]);

	const roleResult = {
		data: roleRowsResult.data?.[0] ?? null,
		error: roleRowsResult.error,
	};
	return mapUserDetailQueriesToOutcome(profileResult, roleResult);
}
