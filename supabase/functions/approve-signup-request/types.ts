import type { SignupRequestRowCore } from '../_shared/signup/requestRowTypes.ts';

export interface Body {
	request_id: string;
}

export type SignupRequestRow = SignupRequestRowCore & {
	lesson_type_id: string;
	offering_id: string;
	offering_option_id: string | null;
	scheduled_class_id: string | null;
};
