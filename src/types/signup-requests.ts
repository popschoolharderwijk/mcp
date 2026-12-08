import type { SignupRequestStatus } from '@/lib/signup-requests/signupRequestStatuses';
import type { SignupRequestTrialFields } from '@/lib/signup-requests/signupRequestsPageHelpers';

export type SignupRequestDetail = {
	id: string;
	first_name: string;
	last_name: string;
	email: string;
	phone_number: string | null;
	parent_name: string | null;
	parent_email: string | null;
	parent_phone_number: string | null;
	date_of_birth: string | null;
	notes: string | null;
	status: SignupRequestStatus;
	created_at: string;
	processed_at: string | null;
	lesson_type_name: string | null;
	lesson_group_name: string | null;
} & Partial<SignupRequestTrialFields>;
