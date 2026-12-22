import type { SignupLessonTypeCellContent } from '@/lib/signup-requests/signupRequestsTableFormatters';

export type SignupLessonTypeCellLine =
	| {
			kind: 'lesson-type';
			lessonType: NonNullable<SignupLessonTypeCellContent['lessonType']>;
	  }
	| { kind: 'text'; text: string; muted?: boolean }
	| { kind: 'waitlist-badge' };

export function buildSignupLessonTypeCellLines(content: SignupLessonTypeCellContent): SignupLessonTypeCellLine[] {
	const lines: SignupLessonTypeCellLine[] = [];

	if (content.lessonType) {
		lines.push({ kind: 'lesson-type', lessonType: content.lessonType });
	}

	if (content.offeringLabel) {
		lines.push({ kind: 'text', text: content.offeringLabel, muted: true });
	}
	if (content.classLabel) {
		lines.push({ kind: 'text', text: content.classLabel, muted: true });
	}
	if (content.showWaitlistBadge) {
		lines.push({ kind: 'waitlist-badge' });
	}
	if (content.optionLabel) {
		lines.push({ kind: 'text', text: content.optionLabel, muted: true });
	}

	return lines;
}
