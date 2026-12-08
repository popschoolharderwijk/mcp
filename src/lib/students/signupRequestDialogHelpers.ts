import type { SignupRequestDetail } from '@/components/students/SignupRequestDialog';

export function hasSignupRequestParentInfo(request: SignupRequestDetail): boolean {
	return Boolean(request.parent_name || request.parent_email || request.parent_phone_number);
}

export function formatSignupRequestDialogTitle(input: {
	firstName?: string | null;
	lastName?: string | null;
	lessonTypeName?: string | null;
}): string {
	const name = [input.firstName, input.lastName].filter(Boolean).join(' ').trim();
	const parts = ['Aanmelding'];
	if (name) parts.push(name);
	if (input.lessonTypeName) parts.push(input.lessonTypeName);
	return parts.join(' · ');
}
