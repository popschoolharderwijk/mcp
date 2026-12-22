export interface Body {
	lesson_agreement_id: string;
	mode?: 'checkout' | 'direct' | 'complete';
	checkout_session_id?: string;
	success_url?: string;
	cancel_url?: string;
}

export interface AgreementRow {
	id: string;
	student_user_id: string;
	is_active: boolean;
	payment_mode: 'subscription' | 'one_off';
	class_status: string;
	price_youth_cents: number;
	price_adult_cents: number;
	start_date: string;
	lesson_type_id: string;
}

export interface ProfileRow {
	email: string;
	first_name: string | null;
	last_name: string | null;
}

export type CheckoutMode = 'checkout' | 'direct' | 'complete';
