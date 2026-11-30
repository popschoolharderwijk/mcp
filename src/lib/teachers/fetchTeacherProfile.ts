import { supabase } from '@/integrations/supabase/client';
import { PROFILE_ADDRESS_SELECT } from '@/lib/profile/profileAddressHelpers';
import type { Teacher } from '@/types/teachers';

type TeacherRow = Pick<Teacher, 'user_id' | 'bio' | 'coc_issued_on' | 'is_active' | 'created_at' | 'updated_at'>;

async function loadTeacherRow(userId: string): Promise<TeacherRow | null> {
	const { data, error } = await supabase
		.from('teachers')
		.select('user_id, bio, coc_issued_on, is_active, created_at, updated_at')
		.eq('user_id', userId)
		.maybeSingle();
	if (error) console.error('Error loading teacher:', error);
	return data ?? null;
}

async function loadTeacherProfileRow(userId: string): Promise<Teacher | null> {
	const { data, error } = await supabase
		.from('profiles')
		.select(
			`user_id, first_name, last_name, email, avatar_url, phone_number, date_of_birth, ${PROFILE_ADDRESS_SELECT}`,
		)
		.eq('user_id', userId)
		.maybeSingle();
	if (error) console.error('Error loading profile:', error);
	return (data as Teacher | null) ?? null;
}

export async function fetchTeacherProfile(userId: string): Promise<Teacher | null> {
	const teacherRow = await loadTeacherRow(userId);
	if (!teacherRow) return null;
	const profileRow = await loadTeacherProfileRow(teacherRow.user_id);
	if (!profileRow) return null;
	return { ...teacherRow, ...profileRow };
}
