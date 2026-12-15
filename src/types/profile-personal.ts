import type { Tables } from '@/integrations/supabase/types';

type ProfileRow = Tables<'profiles'>;

/** Editable personal columns on public.profiles (shared account + dossier forms). */
export type ProfilePersonalFields = Pick<
	ProfileRow,
	'first_name' | 'last_name' | 'email' | 'phone_number' | 'date_of_birth' | 'avatar_url'
>;

export type ProfilePersonalFormState = {
	first_name: string;
	last_name: string;
	email: string;
	phone_number: string;
	date_of_birth: string | null;
};
