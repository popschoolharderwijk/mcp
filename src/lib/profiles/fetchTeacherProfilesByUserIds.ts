import { supabase } from '@/integrations/supabase/client';
import type { User } from '@/types/users';

type TeacherProfileSlice = Pick<User, 'user_id' | 'first_name' | 'last_name' | 'avatar_url' | 'email' | 'phone_number'>;

type AssignedTeacherDisplayRow = {
	user_id: string | null;
	first_name: string | null;
	last_name: string | null;
	avatar_url: string | null;
	email: string | null;
	phone_number: string | null;
};

/** Index assigned_teacher_display rows; skips null user_id (codegen marks view cols nullable). */
export function indexAssignedTeacherDisplayRows(
	rows: readonly AssignedTeacherDisplayRow[],
): Map<string, TeacherProfileSlice> {
	const map = new Map<string, TeacherProfileSlice>();
	for (const row of rows) {
		if (row.user_id == null) continue;
		map.set(row.user_id, {
			user_id: row.user_id,
			first_name: row.first_name ?? '',
			last_name: row.last_name ?? '',
			avatar_url: row.avatar_url,
			email: row.email ?? '',
			phone_number: row.phone_number,
		});
	}
	return map;
}

/** Contact display for assigned teachers — students use assigned_teacher_display (no full profiles). */
export async function fetchTeacherProfilesByUserIds(userIds: string[]): Promise<Map<string, TeacherProfileSlice>> {
	if (userIds.length === 0) {
		return new Map();
	}

	const { data, error } = await supabase
		.from('assigned_teacher_display')
		.select('user_id, first_name, last_name, avatar_url, email, phone_number')
		.in('user_id', userIds);

	if (error) {
		console.error('Error loading teacher profiles:', error);
		return new Map();
	}

	return indexAssignedTeacherDisplayRows(data ?? []);
}
