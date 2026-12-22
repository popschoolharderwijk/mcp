export interface SignupRequest {
	lesson_type_id: string;
	offering_id: string;
	offering_option_id?: string | null;
	scheduled_class_id?: string | null;
	first_name: string;
	last_name: string;
	email: string;
	phone_number?: string | null;
	date_of_birth: string;
	parent_name?: string | null;
	parent_email?: string | null;
	parent_phone_number?: string | null;
	notes?: string | null;
}

export interface OfferingSignupRow {
	id: string;
	lesson_type_id: string;
	is_active: boolean;
	signup_policy: 'join_class' | 'staff_assigned';
	min_age: number | null;
	max_age: number | null;
}
