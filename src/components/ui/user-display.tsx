import { Link } from 'react-router-dom';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { getDisplayName } from '@/lib/display-name';
import { getUserInitials } from '@/lib/user-initials';
import { cn } from '@/lib/utils';
import type { UserOptional } from '@/types/users';

export { getUserInitials } from '@/lib/user-initials';

const interactiveClassName =
	'inline-flex w-auto max-w-full rounded-md px-2 py-1.5 text-inherit no-underline transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';

interface UserDisplayProps {
	/** User profile data */
	profile: UserOptional;
	/** Show email below name */
	showEmail?: boolean;
	/** Text to show after the name (e.g., "(you)") */
	nameSuffix?: React.ReactNode;
	/** Additional className */
	className?: string;
	/** When set, the whole display navigates to this in-app path (mutually exclusive with onClick) */
	to?: string;
	/** When set, the whole display acts as a button (mutually exclusive with to) */
	onClick?: () => void;
}

/**
 * Displays a user with avatar and name in a consistent format.
 * Use this component everywhere a user needs to be displayed.
 */
export function UserDisplay({ profile, showEmail = false, nameSuffix, className, to, onClick }: UserDisplayProps) {
	const displayName = getDisplayName(profile);
	const initials = getUserInitials(profile);
	const interactive = Boolean(to || onClick);

	const body = (
		<>
			<Avatar className="h-8 w-8 flex-shrink-0">
				<AvatarImage src={profile.avatar_url ?? undefined} alt={displayName} />
				<AvatarFallback className="bg-primary/10 text-primary text-xs">{initials}</AvatarFallback>
			</Avatar>
			<div className={cn('min-w-0 text-left', !interactive && 'flex-1')}>
				<p className="font-medium truncate text-sm">
					{displayName}
					{nameSuffix}
				</p>
				{showEmail && profile.email && (
					<p className="text-xs text-muted-foreground truncate">{profile.email}</p>
				)}
			</div>
		</>
	);

	const layoutClass = cn('flex min-w-0 items-center gap-3', interactive ? null : 'w-full', className);

	if (to) {
		return (
			<Link to={to} onClick={(e) => e.stopPropagation()} className={cn(layoutClass, interactiveClassName)}>
				{body}
			</Link>
		);
	}

	if (onClick) {
		return (
			<button
				type="button"
				onClick={(e) => {
					e.stopPropagation();
					onClick();
				}}
				className={cn(layoutClass, interactiveClassName)}
			>
				{body}
			</button>
		);
	}

	return <div className={layoutClass}>{body}</div>;
}
