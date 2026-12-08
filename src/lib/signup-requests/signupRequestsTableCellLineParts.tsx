import { Badge } from '@/components/ui/badge';
import { LessonTypeBadgeList } from '@/components/ui/lesson-type-badge-list';
import type { SignupLessonTypeCellLine } from '@/lib/signup-requests/signupRequestsTableCellHelpers';

interface SignupLessonTypeCellLineItemProps {
	line: SignupLessonTypeCellLine;
}

export function signupLessonTypeCellLineKey(line: SignupLessonTypeCellLine): string {
	if (line.kind === 'lesson-type') return `lesson-type:${line.lessonType.id}`;
	if (line.kind === 'text') return `text:${line.text}:${line.muted ? 'muted' : 'plain'}`;
	return 'waitlist-badge';
}

export function SignupLessonTypeCellLineItem({ line }: SignupLessonTypeCellLineItemProps) {
	const lineKey = signupLessonTypeCellLineKey(line);

	if (line.kind === 'lesson-type') {
		return (
			<div key={lineKey}>
				<LessonTypeBadgeList lessonTypes={[{ id: line.lessonType.id, name: line.lessonType.name }]} />
			</div>
		);
	}

	if (line.kind === 'text') {
		if (line.muted) {
			return (
				<div key={lineKey} className="text-xs text-muted-foreground">
					{line.text}
				</div>
			);
		}
		return (
			<div key={lineKey} className="text-sm">
				{line.text}
			</div>
		);
	}

	return (
		<Badge key={lineKey} variant="outline">
			Wachtlijst
		</Badge>
	);
}
