import type { SupabaseClient } from '@supabase/supabase-js';
import { jsonResponse } from '../http/http.ts';

export interface EnsureStudentIdentity {
	email: string;
	first_name: string;
	last_name: string;
	phone_number: string | null;
	date_of_birth: string | null;
	parent_name: string | null;
	parent_email: string | null;
	parent_phone_number: string | null;
}

function buildStudentAuthCreatePayload(identity: Pick<EnsureStudentIdentity, 'email' | 'first_name' | 'last_name'>) {
	return {
		email: identity.email,
		email_confirm: true,
		user_metadata: {
			first_name: identity.first_name,
			last_name: identity.last_name,
		},
	};
}

export function buildStudentProfileUpdateFields(
	identity: Pick<EnsureStudentIdentity, 'phone_number' | 'date_of_birth'>,
) {
	const profilePatch: { phone_number?: string | null; date_of_birth: string | null } = {
		date_of_birth: identity.date_of_birth,
	};
	if (identity.phone_number != null && identity.phone_number.length > 0) {
		profilePatch.phone_number = identity.phone_number;
	}
	return profilePatch;
}

function buildStudentInsertPayload(
	studentUserId: string,
	identity: Pick<EnsureStudentIdentity, 'parent_name' | 'parent_email' | 'parent_phone_number'>,
) {
	return {
		user_id: studentUserId,
		parent_name: identity.parent_name,
		parent_email: identity.parent_email,
		parent_phone_number: identity.parent_phone_number,
	};
}

async function createStudentUser(
	admin: SupabaseClient,
	identity: EnsureStudentIdentity,
): Promise<{ ok: true; studentUserId: string } | { ok: false; response: Response }> {
	const { data: created, error: createErr } = await admin.auth.admin.createUser(
		buildStudentAuthCreatePayload(identity),
	);
	if (createErr || !created.user) {
		console.error('createUser error', createErr);
		return { ok: false, response: jsonResponse(500, { error: 'Kon gebruiker niet aanmaken' }) };
	}

	await admin.from('profiles').update(buildStudentProfileUpdateFields(identity)).eq('user_id', created.user.id);
	return { ok: true, studentUserId: created.user.id };
}

async function resolveStudentUserId(
	admin: SupabaseClient,
	identity: EnsureStudentIdentity,
): Promise<{ ok: true; studentUserId: string; isNewUser: boolean } | { ok: false; response: Response }> {
	const { data: existingProfile } = await admin
		.from('profiles')
		.select('user_id')
		.eq('email', identity.email)
		.maybeSingle();

	const existingUserId = existingProfile?.user_id ?? null;
	if (existingUserId) return { ok: true, studentUserId: existingUserId, isNewUser: false };

	const created = await createStudentUser(admin, identity);
	if (!created.ok) return created;
	return { ok: true, studentUserId: created.studentUserId, isNewUser: true };
}

async function persistStudentRow(
	admin: SupabaseClient,
	studentUserId: string,
	isNewUser: boolean,
	identity: EnsureStudentIdentity,
	options: { requireExistingStudent: boolean },
): Promise<{ ok: true } | { ok: false; response: Response }> {
	const { data: existingStudent } = await admin
		.from('students')
		.select('user_id')
		.eq('user_id', studentUserId)
		.maybeSingle();

	if (existingStudent) return { ok: true };

	if (!isNewUser && options.requireExistingStudent) {
		return {
			ok: false,
			response: jsonResponse(409, {
				error: 'Er bestaat al een account met dit e-mailadres dat geen leerling is',
			}),
		};
	}

	await admin.from('students').insert(buildStudentInsertPayload(studentUserId, identity));
	return { ok: true };
}

export async function ensureStudentUser(
	admin: SupabaseClient,
	identity: EnsureStudentIdentity,
	options: { requireExistingStudent?: boolean } = {},
): Promise<{ ok: true; studentUserId: string } | { ok: false; response: Response }> {
	const userResult = await resolveStudentUserId(admin, identity);
	if (!userResult.ok) return userResult;

	const persist = await persistStudentRow(admin, userResult.studentUserId, userResult.isNewUser, identity, {
		requireExistingStudent: options.requireExistingStudent === true,
	});
	if (!persist.ok) return persist;

	return { ok: true, studentUserId: userResult.studentUserId };
}
