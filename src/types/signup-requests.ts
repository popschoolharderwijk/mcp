import type { Tables } from '@/integrations/supabase/types';
import type { SignupRequestTrialFields } from '@/lib/signup-requests/signupRequestsPageHelpers';

type SignupRequestRow = Tables<'lesson_signup_requests'>;

export type SignupRequestDetail = Pick<
	SignupRequestRow,
	| 'id'
	| 'first_name'
	| 'last_name'
	| 'email'
	| 'phone_number'
	| 'parent_name'
	| 'parent_email'
	| 'parent_phone_number'
	| 'date_of_birth'
	| 'notes'
	| 'status'
	| 'created_at'
	| 'processed_at'
> & {
	lesson_type_name: string | null;
	lesson_group_name: string | null;
} & Partial<SignupRequestTrialFields>;
