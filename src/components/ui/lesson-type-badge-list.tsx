import { LessonTypeBadge, type LessonTypeData } from '@/components/ui/lesson-type-badge';
import { cn } from '@/lib/utils';

export type LessonTypeBadgeListItem = LessonTypeData & {
	id?: string;
	/** Secondary muted text on the same row (e.g. frequency · teacher). */
	meta?: string;
	inactive?: boolean;
};

interface LessonTypeBadgeListProps {
	lessonTypes: LessonTypeBadgeListItem[];
	className?: string;
}

/** Build a one-item list from a bare name (tables that only have the label). */
export function lessonTypeBadgeItemsFromName(name: string | null | undefined): LessonTypeBadgeListItem[] {
	const trimmed = name?.trim();
	if (!trimmed || trimmed === '—') return [];
	return [{ name: trimmed }];
}

/** Stacked lesson-type names for table cells; optional muted meta per row. */
export function LessonTypeBadgeList({ lessonTypes, className }: LessonTypeBadgeListProps) {
	if (lessonTypes.length === 0) {
		return <span className="text-muted-foreground text-sm">-</span>;
	}

	return (
		<ul className={cn('flex min-w-0 flex-col gap-1', className)}>
			{lessonTypes.map((lessonType, index) => (
				<li
					key={lessonType.id ?? `${lessonType.name}-${index}`}
					className={cn('flex min-w-0 items-center gap-2', lessonType.inactive && 'opacity-60')}
				>
					<LessonTypeBadge lessonType={lessonType} size="sm" className="min-w-0 font-medium" />
					{lessonType.meta ? (
						<span className="min-w-0 truncate text-xs text-muted-foreground">{lessonType.meta}</span>
					) : null}
				</li>
			))}
		</ul>
	);
}
