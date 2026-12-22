import type { SignupRequest } from './types.ts';

export function buildInsertPayload(
	body: SignupRequest,
	selection: { offeringOptionId: string | null; scheduledClassId: string | null },
	confirmation?: { tokenHash: string; expiresAt: string },
) {
	return {
		lesson_type_id: body.lesson_type_id,
		offering_id: body.offering_id,
		offering_option_id: selection.offeringOptionId,
		scheduled_class_id: selection.scheduledClassId,
		first_name: body.first_name.trim(),
		last_name: body.last_name.trim(),
		email: body.email.trim().toLowerCase(),
		phone_number: body.phone_number?.trim() || null,
		date_of_birth: body.date_of_birth.trim(),
		parent_name: body.parent_name?.trim() || null,
		parent_email: body.parent_email?.trim().toLowerCase() || null,
		parent_phone_number: body.parent_phone_number?.trim() || null,
		notes: body.notes?.trim() || null,
		status: 'awaiting_confirmation' as const,
		signup_source: 'public_form',
		confirmation_token_hash: confirmation?.tokenHash ?? null,
		confirmation_expires_at: confirmation?.expiresAt ?? null,
	};
}
