export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
	public: {
		Tables: {
			agenda_event_deviations: {
				Row: {
					actual_date: string;
					actual_start_time: string;
					cancellation_type: Database['public']['Enums']['cancellation_type'] | null;
					cancelled_participant_ids: string[] | null;
					color: string | null;
					created_at: string;
					created_by: string | null;
					description: string | null;
					event_id: string;
					id: string;
					is_cancelled: boolean;
					needs_reschedule: boolean;
					original_date: string;
					original_start_time: string;
					participant_ids: string[] | null;
					reason: string | null;
					spans_end_date: string | null;
					spans_future_occurrences: boolean;
					title: string | null;
					updated_at: string;
					updated_by: string | null;
				};
				ComputedFields: never;
				Insert: {
					actual_date: string;
					actual_start_time: string;
					cancellation_type?: Database['public']['Enums']['cancellation_type'] | null;
					cancelled_participant_ids?: string[] | null;
					color?: string | null;
					created_at?: string;
					created_by?: string | null;
					description?: string | null;
					event_id: string;
					id?: string;
					is_cancelled?: boolean;
					needs_reschedule?: boolean;
					original_date: string;
					original_start_time: string;
					participant_ids?: string[] | null;
					reason?: string | null;
					spans_end_date?: string | null;
					spans_future_occurrences?: boolean;
					title?: string | null;
					updated_at?: string;
					updated_by?: string | null;
				};
				Update: {
					actual_date?: string;
					actual_start_time?: string;
					cancellation_type?: Database['public']['Enums']['cancellation_type'] | null;
					cancelled_participant_ids?: string[] | null;
					color?: string | null;
					created_at?: string;
					created_by?: string | null;
					description?: string | null;
					event_id?: string;
					id?: string;
					is_cancelled?: boolean;
					needs_reschedule?: boolean;
					original_date?: string;
					original_start_time?: string;
					participant_ids?: string[] | null;
					reason?: string | null;
					spans_end_date?: string | null;
					spans_future_occurrences?: boolean;
					title?: string | null;
					updated_at?: string;
					updated_by?: string | null;
				};
				Relationships: [
					{
						foreignKeyName: 'agenda_event_deviations_event_id_fkey';
						columns: ['event_id'];
						isOneToOne: false;
						referencedRelation: 'agenda_events';
						referencedColumns: ['id'];
					},
				];
			};
			agenda_events: {
				Row: {
					color: string | null;
					created_at: string;
					created_by: string | null;
					description: string | null;
					end_date: string | null;
					end_time: string | null;
					id: string;
					is_all_day: boolean;
					owner_user_id: string;
					recurring: boolean;
					recurring_end_date: string | null;
					recurring_frequency: Database['public']['Enums']['lesson_frequency'] | null;
					source_id: string | null;
					source_type: Database['public']['Enums']['agenda_event_source_type'];
					start_date: string;
					start_time: string;
					title: string;
					updated_at: string;
					updated_by: string | null;
				};
				ComputedFields: never;
				Insert: {
					color?: string | null;
					created_at?: string;
					created_by?: string | null;
					description?: string | null;
					end_date?: string | null;
					end_time?: string | null;
					id?: string;
					is_all_day?: boolean;
					owner_user_id: string;
					recurring?: boolean;
					recurring_end_date?: string | null;
					recurring_frequency?: Database['public']['Enums']['lesson_frequency'] | null;
					source_id?: string | null;
					source_type: Database['public']['Enums']['agenda_event_source_type'];
					start_date: string;
					start_time: string;
					title: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Update: {
					color?: string | null;
					created_at?: string;
					created_by?: string | null;
					description?: string | null;
					end_date?: string | null;
					end_time?: string | null;
					id?: string;
					is_all_day?: boolean;
					owner_user_id?: string;
					recurring?: boolean;
					recurring_end_date?: string | null;
					recurring_frequency?: Database['public']['Enums']['lesson_frequency'] | null;
					source_id?: string | null;
					source_type?: Database['public']['Enums']['agenda_event_source_type'];
					start_date?: string;
					start_time?: string;
					title?: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Relationships: [];
			};
			agenda_participants: {
				Row: {
					created_at: string;
					event_id: string;
					id: string;
					user_id: string;
				};
				ComputedFields: never;
				Insert: {
					created_at?: string;
					event_id: string;
					id?: string;
					user_id: string;
				};
				Update: {
					created_at?: string;
					event_id?: string;
					id?: string;
					user_id?: string;
				};
				Relationships: [
					{
						foreignKeyName: 'agenda_participants_event_id_fkey';
						columns: ['event_id'];
						isOneToOne: false;
						referencedRelation: 'agenda_events';
						referencedColumns: ['id'];
					},
				];
			};
			agreement_one_off_payments: {
				Row: {
					agreement_id: string;
					amount_cents: number;
					created_at: string;
					created_by: string | null;
					id: string;
					provider_id: string | null;
					status: string;
					updated_at: string;
					updated_by: string | null;
				};
				ComputedFields: never;
				Insert: {
					agreement_id: string;
					amount_cents: number;
					created_at?: string;
					created_by?: string | null;
					id?: string;
					provider_id?: string | null;
					status: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Update: {
					agreement_id?: string;
					amount_cents?: number;
					created_at?: string;
					created_by?: string | null;
					id?: string;
					provider_id?: string | null;
					status?: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Relationships: [
					{
						foreignKeyName: 'agreement_one_off_payments_agreement_id_fkey';
						columns: ['agreement_id'];
						isOneToOne: false;
						referencedRelation: 'lesson_agreements';
						referencedColumns: ['id'];
					},
				];
			};
			agreement_payment_links: {
				Row: {
					created_at: string;
					lesson_agreement_id: string;
					rotated_at: string;
					token_hash: string;
				};
				ComputedFields: never;
				Insert: {
					created_at?: string;
					lesson_agreement_id: string;
					rotated_at?: string;
					token_hash: string;
				};
				Update: {
					created_at?: string;
					lesson_agreement_id?: string;
					rotated_at?: string;
					token_hash?: string;
				};
				Relationships: [
					{
						foreignKeyName: 'agreement_payment_links_lesson_agreement_id_fkey';
						columns: ['lesson_agreement_id'];
						isOneToOne: true;
						referencedRelation: 'lesson_agreements';
						referencedColumns: ['id'];
					},
				];
			};
			announcements: {
				Row: {
					audience: string[];
					body: string;
					created_at: string;
					created_by: string | null;
					id: string;
					is_active: boolean;
					published_at: string | null;
					title: string;
					updated_at: string;
					updated_by: string | null;
				};
				ComputedFields: never;
				Insert: {
					audience?: string[];
					body: string;
					created_at?: string;
					created_by?: string | null;
					id?: string;
					is_active?: boolean;
					published_at?: string | null;
					title: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Update: {
					audience?: string[];
					body?: string;
					created_at?: string;
					created_by?: string | null;
					id?: string;
					is_active?: boolean;
					published_at?: string | null;
					title?: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Relationships: [];
			};
			app_settings: {
				Row: {
					created_at: string;
					created_by: string | null;
					key: string;
					updated_at: string;
					updated_by: string | null;
					value: NonNullable<Json>;
				};
				ComputedFields: never;
				Insert: {
					created_at?: string;
					created_by?: string | null;
					key: string;
					updated_at?: string;
					updated_by?: string | null;
					value: NonNullable<Json>;
				};
				Update: {
					created_at?: string;
					created_by?: string | null;
					key?: string;
					updated_at?: string;
					updated_by?: string | null;
					value?: NonNullable<Json>;
				};
				Relationships: [];
			};
			email_templates: {
				Row: {
					body_markdown: string;
					created_at: string;
					created_by: string | null;
					event_key: string;
					subject: string;
					updated_at: string;
					updated_by: string | null;
				};
				ComputedFields: never;
				Insert: {
					body_markdown: string;
					created_at?: string;
					created_by?: string | null;
					event_key: string;
					subject: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Update: {
					body_markdown?: string;
					created_at?: string;
					created_by?: string | null;
					event_key?: string;
					subject?: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Relationships: [];
			};
			lesson_agreements: {
				Row: {
					cancellation_effective_date: string | null;
					cancellation_requested_at: string | null;
					commitment_end: string | null;
					created_at: string;
					created_by: string | null;
					end_date: string | null;
					id: string;
					is_active: boolean;
					lesson_form_option_id: string;
					lesson_type_id: string;
					notes: string | null;
					price_adult_cents: number;
					price_youth_cents: number;
					scheduled_class_id: string;
					signup_source: string | null;
					start_date: string;
					stripe_price_id: string | null;
					stripe_schedule_id: string | null;
					student_user_id: string;
					updated_at: string;
					updated_by: string | null;
				};
				ComputedFields: never;
				Insert: {
					cancellation_effective_date?: string | null;
					cancellation_requested_at?: string | null;
					commitment_end?: string | null;
					created_at?: string;
					created_by?: string | null;
					end_date?: string | null;
					id?: string;
					is_active?: boolean;
					lesson_form_option_id: string;
					lesson_type_id: string;
					notes?: string | null;
					price_adult_cents: number;
					price_youth_cents: number;
					scheduled_class_id: string;
					signup_source?: string | null;
					start_date: string;
					stripe_price_id?: string | null;
					stripe_schedule_id?: string | null;
					student_user_id: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Update: {
					cancellation_effective_date?: string | null;
					cancellation_requested_at?: string | null;
					commitment_end?: string | null;
					created_at?: string;
					created_by?: string | null;
					end_date?: string | null;
					id?: string;
					is_active?: boolean;
					lesson_form_option_id?: string;
					lesson_type_id?: string;
					notes?: string | null;
					price_adult_cents?: number;
					price_youth_cents?: number;
					scheduled_class_id?: string;
					signup_source?: string | null;
					start_date?: string;
					stripe_price_id?: string | null;
					stripe_schedule_id?: string | null;
					student_user_id?: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Relationships: [
					{
						foreignKeyName: 'lesson_agreements_lesson_form_option_id_fkey';
						columns: ['lesson_form_option_id'];
						isOneToOne: false;
						referencedRelation: 'lesson_form_options';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'lesson_agreements_lesson_type_id_fkey';
						columns: ['lesson_type_id'];
						isOneToOne: false;
						referencedRelation: 'lesson_types';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'lesson_agreements_scheduled_class_id_fkey';
						columns: ['scheduled_class_id'];
						isOneToOne: false;
						referencedRelation: 'scheduled_classes';
						referencedColumns: ['id'];
					},
				];
			};
			lesson_form_options: {
				Row: {
					created_at: string;
					created_by: string | null;
					duration_minutes: number;
					frequency: Database['public']['Enums']['lesson_frequency'];
					id: string;
					lesson_form_id: string;
					price_adult_cents: number;
					price_youth_cents: number;
					updated_at: string;
					updated_by: string | null;
				};
				ComputedFields: never;
				Insert: {
					created_at?: string;
					created_by?: string | null;
					duration_minutes: number;
					frequency: Database['public']['Enums']['lesson_frequency'];
					id?: string;
					lesson_form_id: string;
					price_adult_cents: number;
					price_youth_cents: number;
					updated_at?: string;
					updated_by?: string | null;
				};
				Update: {
					created_at?: string;
					created_by?: string | null;
					duration_minutes?: number;
					frequency?: Database['public']['Enums']['lesson_frequency'];
					id?: string;
					lesson_form_id?: string;
					price_adult_cents?: number;
					price_youth_cents?: number;
					updated_at?: string;
					updated_by?: string | null;
				};
				Relationships: [
					{
						foreignKeyName: 'lesson_form_options_lesson_form_id_fkey';
						columns: ['lesson_form_id'];
						isOneToOne: false;
						referencedRelation: 'lesson_forms';
						referencedColumns: ['id'];
					},
				];
			};
			lesson_forms: {
				Row: {
					created_at: string;
					created_by: string | null;
					empty_class_policy: Database['public']['Enums']['empty_class_policy'];
					event_mode: Database['public']['Enums']['lesson_form_event_mode'];
					id: string;
					is_active: boolean;
					max_age: number | null;
					max_participants: number;
					min_age: number | null;
					min_participants: number;
					name: string;
					payment_mode: Database['public']['Enums']['lesson_form_payment_mode'];
					series_lesson_count: number | null;
					signup_policy: Database['public']['Enums']['lesson_form_signup_policy'];
					updated_at: string;
					updated_by: string | null;
				};
				ComputedFields: never;
				Insert: {
					created_at?: string;
					created_by?: string | null;
					empty_class_policy: Database['public']['Enums']['empty_class_policy'];
					event_mode: Database['public']['Enums']['lesson_form_event_mode'];
					id?: string;
					is_active?: boolean;
					max_age?: number | null;
					max_participants: number;
					min_age?: number | null;
					min_participants: number;
					name: string;
					payment_mode: Database['public']['Enums']['lesson_form_payment_mode'];
					series_lesson_count?: number | null;
					signup_policy: Database['public']['Enums']['lesson_form_signup_policy'];
					updated_at?: string;
					updated_by?: string | null;
				};
				Update: {
					created_at?: string;
					created_by?: string | null;
					empty_class_policy?: Database['public']['Enums']['empty_class_policy'];
					event_mode?: Database['public']['Enums']['lesson_form_event_mode'];
					id?: string;
					is_active?: boolean;
					max_age?: number | null;
					max_participants?: number;
					min_age?: number | null;
					min_participants?: number;
					name?: string;
					payment_mode?: Database['public']['Enums']['lesson_form_payment_mode'];
					series_lesson_count?: number | null;
					signup_policy?: Database['public']['Enums']['lesson_form_signup_policy'];
					updated_at?: string;
					updated_by?: string | null;
				};
				Relationships: [];
			};
			lesson_signup_requests: {
				Row: {
					confirmation_expires_at: string | null;
					confirmation_token_hash: string | null;
					created_agreement_id: string | null;
					created_at: string;
					created_by: string | null;
					date_of_birth: string;
					email: string;
					first_name: string;
					id: string;
					last_name: string;
					lesson_form_id: string;
					lesson_form_option_id: string | null;
					lesson_type_id: string;
					notes: string | null;
					parent_email: string | null;
					parent_name: string | null;
					parent_phone_number: string | null;
					phone_number: string | null;
					processed_at: string | null;
					processed_by: string | null;
					scheduled_class_id: string | null;
					signup_source: string | null;
					status: Database['public']['Enums']['signup_request_status'];
					student_decision_at: string | null;
					updated_at: string;
					updated_by: string | null;
				};
				ComputedFields: never;
				Insert: {
					confirmation_expires_at?: string | null;
					confirmation_token_hash?: string | null;
					created_agreement_id?: string | null;
					created_at?: string;
					created_by?: string | null;
					date_of_birth: string;
					email: string;
					first_name: string;
					id?: string;
					last_name: string;
					lesson_form_id: string;
					lesson_form_option_id?: string | null;
					lesson_type_id: string;
					notes?: string | null;
					parent_email?: string | null;
					parent_name?: string | null;
					parent_phone_number?: string | null;
					phone_number?: string | null;
					processed_at?: string | null;
					processed_by?: string | null;
					scheduled_class_id?: string | null;
					signup_source?: string | null;
					status?: Database['public']['Enums']['signup_request_status'];
					student_decision_at?: string | null;
					updated_at?: string;
					updated_by?: string | null;
				};
				Update: {
					confirmation_expires_at?: string | null;
					confirmation_token_hash?: string | null;
					created_agreement_id?: string | null;
					created_at?: string;
					created_by?: string | null;
					date_of_birth?: string;
					email?: string;
					first_name?: string;
					id?: string;
					last_name?: string;
					lesson_form_id?: string;
					lesson_form_option_id?: string | null;
					lesson_type_id?: string;
					notes?: string | null;
					parent_email?: string | null;
					parent_name?: string | null;
					parent_phone_number?: string | null;
					phone_number?: string | null;
					processed_at?: string | null;
					processed_by?: string | null;
					scheduled_class_id?: string | null;
					signup_source?: string | null;
					status?: Database['public']['Enums']['signup_request_status'];
					student_decision_at?: string | null;
					updated_at?: string;
					updated_by?: string | null;
				};
				Relationships: [
					{
						foreignKeyName: 'lesson_signup_requests_created_agreement_id_fkey';
						columns: ['created_agreement_id'];
						isOneToOne: false;
						referencedRelation: 'lesson_agreements';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'lesson_signup_requests_lesson_form_id_fkey';
						columns: ['lesson_form_id'];
						isOneToOne: false;
						referencedRelation: 'lesson_forms';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'lesson_signup_requests_lesson_form_option_id_fkey';
						columns: ['lesson_form_option_id'];
						isOneToOne: false;
						referencedRelation: 'lesson_form_options';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'lesson_signup_requests_lesson_type_id_fkey';
						columns: ['lesson_type_id'];
						isOneToOne: false;
						referencedRelation: 'lesson_types';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'lesson_signup_requests_scheduled_class_id_fkey';
						columns: ['scheduled_class_id'];
						isOneToOne: false;
						referencedRelation: 'scheduled_classes';
						referencedColumns: ['id'];
					},
				];
			};
			lesson_type_lesson_forms: {
				Row: {
					created_at: string;
					created_by: string | null;
					is_active: boolean;
					lesson_form_id: string;
					lesson_type_id: string;
					updated_at: string;
					updated_by: string | null;
				};
				ComputedFields: never;
				Insert: {
					created_at?: string;
					created_by?: string | null;
					is_active?: boolean;
					lesson_form_id: string;
					lesson_type_id: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Update: {
					created_at?: string;
					created_by?: string | null;
					is_active?: boolean;
					lesson_form_id?: string;
					lesson_type_id?: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Relationships: [
					{
						foreignKeyName: 'lesson_type_lesson_forms_lesson_form_id_fkey';
						columns: ['lesson_form_id'];
						isOneToOne: false;
						referencedRelation: 'lesson_forms';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'lesson_type_lesson_forms_lesson_type_id_fkey';
						columns: ['lesson_type_id'];
						isOneToOne: false;
						referencedRelation: 'lesson_types';
						referencedColumns: ['id'];
					},
				];
			};
			lesson_types: {
				Row: {
					color: string;
					cost_center: string | null;
					created_at: string;
					created_by: string | null;
					description: string | null;
					icon: string;
					id: string;
					is_active: boolean;
					name: string;
					updated_at: string;
					updated_by: string | null;
				};
				ComputedFields: never;
				Insert: {
					color: string;
					cost_center?: string | null;
					created_at?: string;
					created_by?: string | null;
					description?: string | null;
					icon: string;
					id?: string;
					is_active?: boolean;
					name: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Update: {
					color?: string;
					cost_center?: string | null;
					created_at?: string;
					created_by?: string | null;
					description?: string | null;
					icon?: string;
					id?: string;
					is_active?: boolean;
					name?: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Relationships: [];
			};
			no_lesson_periods: {
				Row: {
					created_at: string;
					created_by: string | null;
					description: string | null;
					end_date: string;
					id: string;
					name: string;
					start_date: string;
					updated_at: string;
					updated_by: string | null;
				};
				ComputedFields: never;
				Insert: {
					created_at?: string;
					created_by?: string | null;
					description?: string | null;
					end_date: string;
					id?: string;
					name: string;
					start_date: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Update: {
					created_at?: string;
					created_by?: string | null;
					description?: string | null;
					end_date?: string;
					id?: string;
					name?: string;
					start_date?: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Relationships: [];
			};
			payment_link_requests: {
				Row: {
					created_at: string;
					id: string;
					lesson_agreement_id: string;
				};
				ComputedFields: never;
				Insert: {
					created_at?: string;
					id?: string;
					lesson_agreement_id: string;
				};
				Update: {
					created_at?: string;
					id?: string;
					lesson_agreement_id?: string;
				};
				Relationships: [
					{
						foreignKeyName: 'payment_link_requests_lesson_agreement_id_fkey';
						columns: ['lesson_agreement_id'];
						isOneToOne: false;
						referencedRelation: 'lesson_agreements';
						referencedColumns: ['id'];
					},
				];
			};
			profiles: {
				Row: {
					avatar_url: string | null;
					city: string | null;
					country_code: string;
					created_at: string;
					created_by: string | null;
					date_of_birth: string | null;
					email: string;
					first_name: string;
					house_number: string | null;
					last_name: string;
					phone_number: string | null;
					postal_code: string | null;
					street_name: string | null;
					updated_at: string;
					updated_by: string | null;
					user_id: string;
				};
				ComputedFields: never;
				Insert: {
					avatar_url?: string | null;
					city?: string | null;
					country_code?: string;
					created_at?: string;
					created_by?: string | null;
					date_of_birth?: string | null;
					email: string;
					first_name: string;
					house_number?: string | null;
					last_name: string;
					phone_number?: string | null;
					postal_code?: string | null;
					street_name?: string | null;
					updated_at?: string;
					updated_by?: string | null;
					user_id: string;
				};
				Update: {
					avatar_url?: string | null;
					city?: string | null;
					country_code?: string;
					created_at?: string;
					created_by?: string | null;
					date_of_birth?: string | null;
					email?: string;
					first_name?: string;
					house_number?: string | null;
					last_name?: string;
					phone_number?: string | null;
					postal_code?: string | null;
					street_name?: string | null;
					updated_at?: string;
					updated_by?: string | null;
					user_id?: string;
				};
				Relationships: [];
			};
			project_domains: {
				Row: {
					created_at: string;
					created_by: string | null;
					id: string;
					is_active: boolean;
					name: string;
					updated_at: string;
					updated_by: string | null;
				};
				ComputedFields: never;
				Insert: {
					created_at?: string;
					created_by?: string | null;
					id?: string;
					is_active?: boolean;
					name: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Update: {
					created_at?: string;
					created_by?: string | null;
					id?: string;
					is_active?: boolean;
					name?: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Relationships: [];
			};
			project_labels: {
				Row: {
					created_at: string;
					created_by: string | null;
					domain_id: string;
					id: string;
					is_active: boolean;
					name: string;
					updated_at: string;
					updated_by: string | null;
				};
				ComputedFields: never;
				Insert: {
					created_at?: string;
					created_by?: string | null;
					domain_id: string;
					id?: string;
					is_active?: boolean;
					name: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Update: {
					created_at?: string;
					created_by?: string | null;
					domain_id?: string;
					id?: string;
					is_active?: boolean;
					name?: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Relationships: [
					{
						foreignKeyName: 'project_labels_domain_id_fkey';
						columns: ['domain_id'];
						isOneToOne: false;
						referencedRelation: 'project_domains';
						referencedColumns: ['id'];
					},
				];
			};
			projects: {
				Row: {
					cost_center: string | null;
					created_at: string;
					created_by: string | null;
					description: string | null;
					id: string;
					is_active: boolean;
					label_id: string;
					name: string;
					owner_user_id: string;
					updated_at: string;
					updated_by: string | null;
				};
				ComputedFields: never;
				Insert: {
					cost_center?: string | null;
					created_at?: string;
					created_by?: string | null;
					description?: string | null;
					id?: string;
					is_active?: boolean;
					label_id: string;
					name: string;
					owner_user_id: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Update: {
					cost_center?: string | null;
					created_at?: string;
					created_by?: string | null;
					description?: string | null;
					id?: string;
					is_active?: boolean;
					label_id?: string;
					name?: string;
					owner_user_id?: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Relationships: [
					{
						foreignKeyName: 'projects_label_id_fkey';
						columns: ['label_id'];
						isOneToOne: false;
						referencedRelation: 'project_labels';
						referencedColumns: ['id'];
					},
				];
			};
			rooms: {
				Row: {
					categories: string[];
					color: string;
					created_at: string;
					created_by: string | null;
					description: string | null;
					facilities: string[];
					id: string;
					image_url: string | null;
					is_active: boolean;
					max_capacity: number;
					name: string;
					notes: string | null;
					updated_at: string;
					updated_by: string | null;
					visibility: Database['public']['Enums']['room_visibility'];
				};
				ComputedFields: never;
				Insert: {
					categories?: string[];
					color?: string;
					created_at?: string;
					created_by?: string | null;
					description?: string | null;
					facilities?: string[];
					id?: string;
					image_url?: string | null;
					is_active?: boolean;
					max_capacity?: number;
					name: string;
					notes?: string | null;
					updated_at?: string;
					updated_by?: string | null;
					visibility?: Database['public']['Enums']['room_visibility'];
				};
				Update: {
					categories?: string[];
					color?: string;
					created_at?: string;
					created_by?: string | null;
					description?: string | null;
					facilities?: string[];
					id?: string;
					image_url?: string | null;
					is_active?: boolean;
					max_capacity?: number;
					name?: string;
					notes?: string | null;
					updated_at?: string;
					updated_by?: string | null;
					visibility?: Database['public']['Enums']['room_visibility'];
				};
				Relationships: [];
			};
			scheduled_classes: {
				Row: {
					class_status: Database['public']['Enums']['class_status'];
					created_at: string;
					created_by: string | null;
					day_of_week: number;
					duration_minutes: number;
					empty_class_policy: Database['public']['Enums']['empty_class_policy'];
					end_date: string | null;
					frequency: Database['public']['Enums']['lesson_frequency'];
					id: string;
					lesson_form_id: string;
					lesson_form_option_id: string;
					lesson_type_id: string;
					max_age: number | null;
					max_participants: number;
					min_age: number | null;
					min_participants: number;
					price_adult_cents: number;
					price_youth_cents: number;
					room_id: string | null;
					series_lesson_count: number | null;
					start_date: string;
					start_time: string;
					teacher_user_id: string;
					updated_at: string;
					updated_by: string | null;
				};
				ComputedFields: never;
				Insert: {
					class_status?: Database['public']['Enums']['class_status'];
					created_at?: string;
					created_by?: string | null;
					day_of_week: number;
					duration_minutes: number;
					empty_class_policy: Database['public']['Enums']['empty_class_policy'];
					end_date?: string | null;
					frequency: Database['public']['Enums']['lesson_frequency'];
					id?: string;
					lesson_form_id: string;
					lesson_form_option_id: string;
					lesson_type_id: string;
					max_age?: number | null;
					max_participants: number;
					min_age?: number | null;
					min_participants: number;
					price_adult_cents: number;
					price_youth_cents: number;
					room_id?: string | null;
					series_lesson_count?: number | null;
					start_date: string;
					start_time: string;
					teacher_user_id: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Update: {
					class_status?: Database['public']['Enums']['class_status'];
					created_at?: string;
					created_by?: string | null;
					day_of_week?: number;
					duration_minutes?: number;
					empty_class_policy?: Database['public']['Enums']['empty_class_policy'];
					end_date?: string | null;
					frequency?: Database['public']['Enums']['lesson_frequency'];
					id?: string;
					lesson_form_id?: string;
					lesson_form_option_id?: string;
					lesson_type_id?: string;
					max_age?: number | null;
					max_participants?: number;
					min_age?: number | null;
					min_participants?: number;
					price_adult_cents?: number;
					price_youth_cents?: number;
					room_id?: string | null;
					series_lesson_count?: number | null;
					start_date?: string;
					start_time?: string;
					teacher_user_id?: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Relationships: [
					{
						foreignKeyName: 'scheduled_classes_lesson_form_id_fkey';
						columns: ['lesson_form_id'];
						isOneToOne: false;
						referencedRelation: 'lesson_forms';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'scheduled_classes_lesson_form_option_id_fkey';
						columns: ['lesson_form_option_id'];
						isOneToOne: false;
						referencedRelation: 'lesson_form_options';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'scheduled_classes_lesson_type_id_fkey';
						columns: ['lesson_type_id'];
						isOneToOne: false;
						referencedRelation: 'lesson_types';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'scheduled_classes_room_id_fkey';
						columns: ['room_id'];
						isOneToOne: false;
						referencedRelation: 'rooms';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'scheduled_classes_teacher_user_id_fkey';
						columns: ['teacher_user_id'];
						isOneToOne: false;
						referencedRelation: 'teachers';
						referencedColumns: ['user_id'];
					},
				];
			};
			signup_submit_attempts: {
				Row: {
					client_ip: string | null;
					created_at: string;
					email_normalized: string;
					id: string;
				};
				ComputedFields: never;
				Insert: {
					client_ip?: string | null;
					created_at?: string;
					email_normalized: string;
					id?: string;
				};
				Update: {
					client_ip?: string | null;
					created_at?: string;
					email_normalized?: string;
					id?: string;
				};
				Relationships: [];
			};
			stripe_checkout_invitations: {
				Row: {
					created_at: string;
					id: string;
					lesson_agreement_id: string;
					recipient_email: string;
					sent_at: string;
					sent_by: string | null;
				};
				ComputedFields: never;
				Insert: {
					created_at?: string;
					id?: string;
					lesson_agreement_id: string;
					recipient_email: string;
					sent_at?: string;
					sent_by?: string | null;
				};
				Update: {
					created_at?: string;
					id?: string;
					lesson_agreement_id?: string;
					recipient_email?: string;
					sent_at?: string;
					sent_by?: string | null;
				};
				Relationships: [
					{
						foreignKeyName: 'stripe_checkout_invitations_lesson_agreement_id_fkey';
						columns: ['lesson_agreement_id'];
						isOneToOne: false;
						referencedRelation: 'lesson_agreements';
						referencedColumns: ['id'];
					},
				];
			};
			stripe_customers: {
				Row: {
					created_at: string;
					created_by: string | null;
					stripe_customer_id: string;
					updated_at: string;
					updated_by: string | null;
					user_id: string;
				};
				ComputedFields: never;
				Insert: {
					created_at?: string;
					created_by?: string | null;
					stripe_customer_id: string;
					updated_at?: string;
					updated_by?: string | null;
					user_id: string;
				};
				Update: {
					created_at?: string;
					created_by?: string | null;
					stripe_customer_id?: string;
					updated_at?: string;
					updated_by?: string | null;
					user_id?: string;
				};
				Relationships: [];
			};
			students: {
				Row: {
					created_at: string;
					created_by: string | null;
					parent_email: string | null;
					parent_name: string | null;
					parent_phone_number: string | null;
					updated_at: string;
					updated_by: string | null;
					user_id: string;
				};
				ComputedFields: never;
				Insert: {
					created_at?: string;
					created_by?: string | null;
					parent_email?: string | null;
					parent_name?: string | null;
					parent_phone_number?: string | null;
					updated_at?: string;
					updated_by?: string | null;
					user_id: string;
				};
				Update: {
					created_at?: string;
					created_by?: string | null;
					parent_email?: string | null;
					parent_name?: string | null;
					parent_phone_number?: string | null;
					updated_at?: string;
					updated_by?: string | null;
					user_id?: string;
				};
				Relationships: [];
			};
			subscription_invoices: {
				Row: {
					amount_due: number;
					amount_paid: number;
					created_at: string;
					created_by: string | null;
					currency: string;
					hosted_invoice_url: string | null;
					id: string;
					invoice_pdf: string | null;
					paid_at: string | null;
					period_end: string | null;
					period_start: string | null;
					status: string;
					stripe_invoice_id: string;
					subscription_id: string;
					updated_at: string;
					updated_by: string | null;
				};
				ComputedFields: never;
				Insert: {
					amount_due: number;
					amount_paid?: number;
					created_at?: string;
					created_by?: string | null;
					currency?: string;
					hosted_invoice_url?: string | null;
					id?: string;
					invoice_pdf?: string | null;
					paid_at?: string | null;
					period_end?: string | null;
					period_start?: string | null;
					status: string;
					stripe_invoice_id: string;
					subscription_id: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Update: {
					amount_due?: number;
					amount_paid?: number;
					created_at?: string;
					created_by?: string | null;
					currency?: string;
					hosted_invoice_url?: string | null;
					id?: string;
					invoice_pdf?: string | null;
					paid_at?: string | null;
					period_end?: string | null;
					period_start?: string | null;
					status?: string;
					stripe_invoice_id?: string;
					subscription_id?: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Relationships: [
					{
						foreignKeyName: 'subscription_invoices_subscription_id_fkey';
						columns: ['subscription_id'];
						isOneToOne: false;
						referencedRelation: 'subscriptions';
						referencedColumns: ['id'];
					},
				];
			};
			subscriptions: {
				Row: {
					cancel_at: string | null;
					canceled_at: string | null;
					created_at: string;
					created_by: string | null;
					current_period_end: string | null;
					current_period_start: string | null;
					default_payment_method_brand: string | null;
					id: string;
					latest_invoice_id: string | null;
					lesson_agreement_id: string;
					status: string;
					stripe_customer_id: string;
					stripe_price_id: string;
					stripe_schedule_id: string | null;
					stripe_subscription_id: string | null;
					updated_at: string;
					updated_by: string | null;
				};
				ComputedFields: never;
				Insert: {
					cancel_at?: string | null;
					canceled_at?: string | null;
					created_at?: string;
					created_by?: string | null;
					current_period_end?: string | null;
					current_period_start?: string | null;
					default_payment_method_brand?: string | null;
					id?: string;
					latest_invoice_id?: string | null;
					lesson_agreement_id: string;
					status: string;
					stripe_customer_id: string;
					stripe_price_id: string;
					stripe_schedule_id?: string | null;
					stripe_subscription_id?: string | null;
					updated_at?: string;
					updated_by?: string | null;
				};
				Update: {
					cancel_at?: string | null;
					canceled_at?: string | null;
					created_at?: string;
					created_by?: string | null;
					current_period_end?: string | null;
					current_period_start?: string | null;
					default_payment_method_brand?: string | null;
					id?: string;
					latest_invoice_id?: string | null;
					lesson_agreement_id?: string;
					status?: string;
					stripe_customer_id?: string;
					stripe_price_id?: string;
					stripe_schedule_id?: string | null;
					stripe_subscription_id?: string | null;
					updated_at?: string;
					updated_by?: string | null;
				};
				Relationships: [
					{
						foreignKeyName: 'subscriptions_lesson_agreement_id_fkey';
						columns: ['lesson_agreement_id'];
						isOneToOne: false;
						referencedRelation: 'lesson_agreements';
						referencedColumns: ['id'];
					},
				];
			};
			teacher_availability: {
				Row: {
					created_at: string;
					created_by: string | null;
					day_of_week: number;
					end_time: string;
					id: string;
					room_id: string | null;
					start_time: string;
					teacher_user_id: string;
					updated_at: string;
					updated_by: string | null;
				};
				ComputedFields: never;
				Insert: {
					created_at?: string;
					created_by?: string | null;
					day_of_week: number;
					end_time: string;
					id?: string;
					room_id?: string | null;
					start_time: string;
					teacher_user_id: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Update: {
					created_at?: string;
					created_by?: string | null;
					day_of_week?: number;
					end_time?: string;
					id?: string;
					room_id?: string | null;
					start_time?: string;
					teacher_user_id?: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Relationships: [
					{
						foreignKeyName: 'teacher_availability_room_id_fkey';
						columns: ['room_id'];
						isOneToOne: false;
						referencedRelation: 'rooms';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'teacher_availability_teacher_user_id_fkey';
						columns: ['teacher_user_id'];
						isOneToOne: false;
						referencedRelation: 'teachers';
						referencedColumns: ['user_id'];
					},
				];
			};
			teacher_lesson_types: {
				Row: {
					created_at: string;
					lesson_type_id: string;
					teacher_user_id: string;
				};
				ComputedFields: never;
				Insert: {
					created_at?: string;
					lesson_type_id: string;
					teacher_user_id: string;
				};
				Update: {
					created_at?: string;
					lesson_type_id?: string;
					teacher_user_id?: string;
				};
				Relationships: [
					{
						foreignKeyName: 'teacher_lesson_types_lesson_type_id_fkey';
						columns: ['lesson_type_id'];
						isOneToOne: false;
						referencedRelation: 'lesson_types';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'teacher_lesson_types_teacher_user_id_fkey';
						columns: ['teacher_user_id'];
						isOneToOne: false;
						referencedRelation: 'teachers';
						referencedColumns: ['user_id'];
					},
				];
			};
			teachers: {
				Row: {
					bio: string | null;
					coc_issued_on: string | null;
					created_at: string;
					created_by: string | null;
					is_active: boolean;
					updated_at: string;
					updated_by: string | null;
					user_id: string;
				};
				ComputedFields: never;
				Insert: {
					bio?: string | null;
					coc_issued_on?: string | null;
					created_at?: string;
					created_by?: string | null;
					is_active?: boolean;
					updated_at?: string;
					updated_by?: string | null;
					user_id: string;
				};
				Update: {
					bio?: string | null;
					coc_issued_on?: string | null;
					created_at?: string;
					created_by?: string | null;
					is_active?: boolean;
					updated_at?: string;
					updated_by?: string | null;
					user_id?: string;
				};
				Relationships: [];
			};
			trial_lessons: {
				Row: {
					agenda_event_id: string | null;
					cancelled_at: string | null;
					created_at: string;
					created_by: string | null;
					duration_minutes: number;
					given_at: string | null;
					id: string;
					lesson_form_id: string | null;
					lesson_form_option_id: string | null;
					lesson_type_id: string;
					notes: string | null;
					room_id: string | null;
					scheduled_class_id: string | null;
					scheduled_date: string;
					scheduled_start_time: string;
					signup_request_id: string;
					student_user_id: string;
					teacher_user_id: string;
					updated_at: string;
					updated_by: string | null;
				};
				ComputedFields: never;
				Insert: {
					agenda_event_id?: string | null;
					cancelled_at?: string | null;
					created_at?: string;
					created_by?: string | null;
					duration_minutes: number;
					given_at?: string | null;
					id?: string;
					lesson_form_id?: string | null;
					lesson_form_option_id?: string | null;
					lesson_type_id: string;
					notes?: string | null;
					room_id?: string | null;
					scheduled_class_id?: string | null;
					scheduled_date: string;
					scheduled_start_time: string;
					signup_request_id: string;
					student_user_id: string;
					teacher_user_id: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Update: {
					agenda_event_id?: string | null;
					cancelled_at?: string | null;
					created_at?: string;
					created_by?: string | null;
					duration_minutes?: number;
					given_at?: string | null;
					id?: string;
					lesson_form_id?: string | null;
					lesson_form_option_id?: string | null;
					lesson_type_id?: string;
					notes?: string | null;
					room_id?: string | null;
					scheduled_class_id?: string | null;
					scheduled_date?: string;
					scheduled_start_time?: string;
					signup_request_id?: string;
					student_user_id?: string;
					teacher_user_id?: string;
					updated_at?: string;
					updated_by?: string | null;
				};
				Relationships: [
					{
						foreignKeyName: 'trial_lessons_agenda_event_id_fkey';
						columns: ['agenda_event_id'];
						isOneToOne: false;
						referencedRelation: 'agenda_events';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'trial_lessons_lesson_form_id_fkey';
						columns: ['lesson_form_id'];
						isOneToOne: false;
						referencedRelation: 'lesson_forms';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'trial_lessons_lesson_form_option_id_fkey';
						columns: ['lesson_form_option_id'];
						isOneToOne: false;
						referencedRelation: 'lesson_form_options';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'trial_lessons_lesson_type_id_fkey';
						columns: ['lesson_type_id'];
						isOneToOne: false;
						referencedRelation: 'lesson_types';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'trial_lessons_room_id_fkey';
						columns: ['room_id'];
						isOneToOne: false;
						referencedRelation: 'rooms';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'trial_lessons_scheduled_class_id_fkey';
						columns: ['scheduled_class_id'];
						isOneToOne: false;
						referencedRelation: 'scheduled_classes';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'trial_lessons_signup_request_id_fkey';
						columns: ['signup_request_id'];
						isOneToOne: false;
						referencedRelation: 'lesson_signup_requests';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'trial_lessons_teacher_user_id_fkey';
						columns: ['teacher_user_id'];
						isOneToOne: false;
						referencedRelation: 'teachers';
						referencedColumns: ['user_id'];
					},
				];
			};
			user_roles: {
				Row: {
					created_at: string;
					created_by: string | null;
					role: Database['public']['Enums']['app_role'];
					updated_at: string;
					updated_by: string | null;
					user_id: string;
				};
				ComputedFields: never;
				Insert: {
					created_at?: string;
					created_by?: string | null;
					role: Database['public']['Enums']['app_role'];
					updated_at?: string;
					updated_by?: string | null;
					user_id: string;
				};
				Update: {
					created_at?: string;
					created_by?: string | null;
					role?: Database['public']['Enums']['app_role'];
					updated_at?: string;
					updated_by?: string | null;
					user_id?: string;
				};
				Relationships: [];
			};
			user_tip_progress: {
				Row: {
					last_action_at: string | null;
					status: string;
					tip_id: string;
					updated_at: string;
					user_id: string;
				};
				ComputedFields: never;
				Insert: {
					last_action_at?: string | null;
					status: string;
					tip_id: string;
					updated_at?: string;
					user_id: string;
				};
				Update: {
					last_action_at?: string | null;
					status?: string;
					tip_id?: string;
					updated_at?: string;
					user_id?: string;
				};
				Relationships: [];
			};
		};
		Views: {
			assigned_teacher_display: {
				Row: {
					avatar_url: string | null;
					email: string | null;
					first_name: string | null;
					last_name: string | null;
					phone_number: string | null;
					user_id: string | null;
				};
				ComputedFields: never;
				Relationships: [];
			};
			view_profiles_with_display_name: {
				Row: {
					avatar_url: string | null;
					created_at: string;
					date_of_birth: string | null;
					display_name: string | null;
					email: string;
					first_name: string;
					last_name: string;
					phone_number: string | null;
					user_id: string;
				};
				ComputedFields: never;
				Insert: {
					avatar_url?: string | null;
					created_at?: string | null;
					date_of_birth?: string | null;
					display_name?: never;
					email?: string | null;
					first_name?: string | null;
					last_name?: string | null;
					phone_number?: string | null;
					user_id?: string | null;
				};
				Update: {
					avatar_url?: string | null;
					created_at?: string | null;
					date_of_birth?: string | null;
					display_name?: never;
					email?: string | null;
					first_name?: string | null;
					last_name?: string | null;
					phone_number?: string | null;
					user_id?: string | null;
				};
				Relationships: [];
			};
		};
		Functions: {
			apply_audit_trail: { Args: { p_table: unknown }; Returns: undefined };
			authenticated_has_execute_on: { Args: { p_regprocedure: string }; Returns: boolean };
			can_delete_user: { Args: { _target_id: string }; Returns: boolean };
			cancel_lesson_agreement: {
				Args: { p_agreement_id: string };
				Returns: {
					cancellation_effective_date: string;
					cancellation_requested_at: string;
					end_date: string;
				}[];
			};
			check_rls_enabled: { Args: { p_table_name: string }; Returns: boolean };
			check_rls_forced: { Args: { p_table_name: string }; Returns: boolean };
			cleanup_student_if_no_agreements: { Args: { _user_id: string }; Returns: undefined };
			current_user_id: { Args: Record<PropertyKey, never>; Returns: string };
			end_recurring_deviation_from_week: {
				Args: { p_deviation_id: string; p_week_date: string };
				Returns: string;
			};
			ensure_student_exists: { Args: { _user_id: string }; Returns: undefined };
			ensure_week_shows_original_slot: {
				Args: { p_event_id: string; p_scope: string; p_week_date: string };
				Returns: string;
			};
			function_exists: { Args: { p_regprocedure: string }; Returns: boolean };
			get_class_roster_display_names: {
				Args: { _on_date: string; _scheduled_class_id: string };
				Returns: {
					display_name: string;
					student_user_id: string;
				}[];
			};
			get_hours_report: {
				Args: { p_end_date: string; p_start_date: string; p_teacher_user_id?: string };
				Returns: Json;
			};
			get_lesson_agreements_paginated: {
				Args: {
					p_is_active?: boolean;
					p_lesson_type_id?: string;
					p_limit?: number;
					p_offset?: number;
					p_search?: string;
					p_sort_column?: string;
					p_sort_direction?: string;
					p_student_user_id?: string;
					p_teacher_user_id?: string;
				};
				Returns: Json;
			};
			get_mandates_paginated: {
				Args: {
					p_limit?: number;
					p_offset?: number;
					p_search?: string;
					p_sort_column?: string;
					p_sort_direction?: string;
					p_tab?: string;
				};
				Returns: Json;
			};
			get_mandates_tab_counts: { Args: Record<PropertyKey, never>; Returns: Json };
			get_public_function_pronames: { Args: Record<PropertyKey, never>; Returns: string[] };
			get_public_signup_joinable_classes: {
				Args: { p_date_of_birth: string; p_lesson_form_id: string; p_lesson_type_id: string };
				Returns: {
					day_of_week: number;
					duration_minutes: number;
					frequency: Database['public']['Enums']['lesson_frequency'];
					id: string;
					max_age: number;
					min_age: number;
					price_adult_cents: number;
					price_youth_cents: number;
					seats_left: number;
					start_date: string;
					start_time: string;
					teacher_name: string;
				}[];
			};
			get_public_table_names: {
				Args: Record<PropertyKey, never>;
				Returns: {
					table_name: string;
				}[];
			};
			get_public_views_security_mode: {
				Args: Record<PropertyKey, never>;
				Returns: {
					security_invoker: boolean;
					view_name: string;
					view_owner: string;
				}[];
			};
			get_signup_requests_paginated: {
				Args: {
					p_limit?: number;
					p_offset?: number;
					p_search?: string;
					p_sort_column?: string;
					p_sort_direction?: string;
					p_status?: string;
					p_view?: string;
				};
				Returns: Json;
			};
			get_student_status: { Args: { _user_id: string }; Returns: string };
			get_students_paginated: {
				Args: {
					p_include_agreements?: boolean;
					p_lesson_type_id?: string;
					p_limit?: number;
					p_offset?: number;
					p_search?: string;
					p_sort_column?: string;
					p_sort_direction?: string;
					p_status?: string;
				};
				Returns: Json;
			};
			get_table_policies: { Args: { p_table_name: string }; Returns: string[] };
			get_teachers_paginated: {
				Args: {
					p_lesson_type_id?: string;
					p_limit?: number;
					p_offset?: number;
					p_search?: string;
					p_sort_column?: string;
					p_sort_direction?: string;
					p_status?: string;
				};
				Returns: Json;
			};
			get_users_paginated: {
				Args: {
					p_limit?: number;
					p_offset?: number;
					p_role?: string;
					p_search?: string;
					p_sort_column?: string;
					p_sort_direction?: string;
				};
				Returns: Json;
			};
			is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
			is_privileged: { Args: Record<PropertyKey, never>; Returns: boolean };
			is_self_or_admin: { Args: { _user_id: string }; Returns: boolean };
			is_self_or_privileged: { Args: { _user_id: string }; Returns: boolean };
			is_site_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
			is_staff: { Args: Record<PropertyKey, never>; Returns: boolean };
			is_valid_country_code: { Args: { p_code: string }; Returns: boolean };
			is_valid_phone_number: { Args: { p_phone: string }; Returns: boolean };
			normalize_compact_text: { Args: { p_value: string }; Returns: string };
			normalize_trim_text: { Args: { p_value: string }; Returns: string };
			policy_exists: { Args: { p_policy_name: string; p_table_name: string }; Returns: boolean };
			recompute_fixed_series_end_dates: { Args: Record<PropertyKey, never>; Returns: undefined };
			shift_recurring_deviation_to_next_week: { Args: { p_deviation_id: string }; Returns: string };
			slugify: { Args: { p_value: string }; Returns: string };
			submit_trial_decision: {
				Args: { p_decision: string; p_trial_id: string };
				Returns: {
					agenda_event_id: string | null;
					cancelled_at: string | null;
					created_at: string;
					created_by: string | null;
					duration_minutes: number;
					given_at: string | null;
					id: string;
					lesson_form_id: string | null;
					lesson_form_option_id: string | null;
					lesson_type_id: string;
					notes: string | null;
					room_id: string | null;
					scheduled_class_id: string | null;
					scheduled_date: string;
					scheduled_start_time: string;
					signup_request_id: string;
					student_user_id: string;
					teacher_user_id: string;
					updated_at: string;
					updated_by: string | null;
				};
				SetofOptions: {
					from: '*';
					to: 'trial_lessons';
					isOneToOne: true;
					isSetofReturn: false;
				};
			};
			sync_scheduled_class_event_participants: { Args: { _event_id: string }; Returns: undefined };
		};
		Enums: {
			agenda_event_source_type: 'manual' | 'scheduled_class' | 'project' | 'trial_lesson';
			app_role: 'site_admin' | 'admin' | 'staff';
			cancellation_type: 'student' | 'teacher';
			class_status: 'forming' | 'active' | 'underfilled' | 'closed';
			empty_class_policy: 'keep' | 'close';
			lesson_form_event_mode: 'recurring' | 'fixed_series';
			lesson_form_payment_mode: 'subscription' | 'one_off';
			lesson_form_signup_policy: 'join_class' | 'staff_assigned';
			lesson_frequency: 'daily' | 'weekly' | 'biweekly' | 'monthly';
			room_visibility: 'public' | 'internal' | 'hidden';
			signup_request_status:
				| 'awaiting_confirmation'
				| 'pending'
				| 'trial_scheduled'
				| 'trial_given'
				| 'agreement_requested'
				| 'agreement_declined'
				| 'agreement_created'
				| 'rejected';
		};
		CompositeTypes: {
			[_ in never]: never;
		};
	};
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
	DefaultSchemaTableNameOrOptions extends
		| keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
		| { schema: keyof DatabaseWithoutInternals },
	TableName extends DefaultSchemaTableNameOrOptions extends {
		schema: keyof DatabaseWithoutInternals;
	}
		? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
				DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
		: never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
	? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
			DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
			Row: infer R;
		}
		? R
		: never
	: DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
		? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
				Row: infer R;
			}
			? R
			: never
		: never;

export type TablesInsert<
	DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
	TableName extends DefaultSchemaTableNameOrOptions extends {
		schema: keyof DatabaseWithoutInternals;
	}
		? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
		: never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
	? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
			Insert: infer I;
		}
		? I
		: never
	: DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
		? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
				Insert: infer I;
			}
			? I
			: never
		: never;

export type TablesUpdate<
	DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
	TableName extends DefaultSchemaTableNameOrOptions extends {
		schema: keyof DatabaseWithoutInternals;
	}
		? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
		: never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
	? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
			Update: infer U;
		}
		? U
		: never
	: DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
		? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
				Update: infer U;
			}
			? U
			: never
		: never;

export type Enums<
	DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
	EnumName extends DefaultSchemaEnumNameOrOptions extends {
		schema: keyof DatabaseWithoutInternals;
	}
		? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
		: never = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
	? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
	: DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
		? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
		: never;

export type CompositeTypes<
	PublicCompositeTypeNameOrOptions extends
		| keyof DefaultSchema['CompositeTypes']
		| { schema: keyof DatabaseWithoutInternals },
	CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
		schema: keyof DatabaseWithoutInternals;
	}
		? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
		: never = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
	? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
	: PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
		? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
		: never;

export const Constants = {
	public: {
		Enums: {
			agenda_event_source_type: ['manual', 'scheduled_class', 'project', 'trial_lesson'],
			app_role: ['site_admin', 'admin', 'staff'],
			cancellation_type: ['student', 'teacher'],
			class_status: ['forming', 'active', 'underfilled', 'closed'],
			empty_class_policy: ['keep', 'close'],
			lesson_form_event_mode: ['recurring', 'fixed_series'],
			lesson_form_payment_mode: ['subscription', 'one_off'],
			lesson_form_signup_policy: ['join_class', 'staff_assigned'],
			lesson_frequency: ['daily', 'weekly', 'biweekly', 'monthly'],
			room_visibility: ['public', 'internal', 'hidden'],
			signup_request_status: [
				'awaiting_confirmation',
				'pending',
				'trial_scheduled',
				'trial_given',
				'agreement_requested',
				'agreement_declined',
				'agreement_created',
				'rejected',
			],
		},
	},
} as const;
