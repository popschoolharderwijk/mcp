import type { SignupRequestDetail } from '@/components/students/SignupRequestDialog';

export function hasSignupRequestParentInfo(request: SignupRequestDetail): boolean {
	return Boolean(request.parent_name || request.parent_email || request.parent_phone_number);
}
