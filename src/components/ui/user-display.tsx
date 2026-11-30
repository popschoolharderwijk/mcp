import { Link } from 'react-router-dom';
import type { PersonProfileKind } from '@/components/profile/PersonProfileDialog';
import { usePersonProfile } from '@/components/profile/PersonProfileProvider';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { getDisplayName } from '@/lib/display-name';
import { getUserInitials } from '@/lib/user-initials';
import { cn } from '@/lib/utils';
import type { UserOptional } from '@/types/users';

export { getUserInitials } from '@/lib/user-initials';

const interactiveClassName =
	'inline-flex w-auto max-w-full rounded-md px-2 py-1.5 text-inherit no-underline transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';

interface UserDisplayStaticProps {
	profile: UserOptional;
	showEmail?: boolean;
	nameSuffix?: React.ReactNode;
	className?: string;
}

interface UserDisplayProps extends UserDisplayStaticProps {
	kind: PersonProfileKind;
	/** Escape hatch: navigate instead of peek (mutually exclusive with onClick). */
	to?: string;
	/** Escape hatch: custom click instead of peek (mutually exclusive with to). */
	onClick?: () => void;
}

function UserDisplayBody({
	profile,
	showEmail,
	nameSuffix,
	interactive,
}: {
	profile: UserOptional;
	showEmail: boolean;
	nameSuffix?: React.ReactNode;
	interactive: boolean;
}) {
	const displayName = getDisplayName(profile);
	const initials = getUserInitials(profile);
	return (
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
				{showEmail && profile.email ? (
					<p className="text-xs text-muted-foreground truncate">{profile.email}</p>
				) : null}
			</div>
		</>
	);
}

/** Non-interactive avatar + name. Safe outside PersonProfileProvider (e.g. `/pay`). */
export function UserDisplayStatic({ profile, showEmail = false, nameSuffix, className }: UserDisplayStaticProps) {
	return (
		<div className={cn('flex min-w-0 w-full items-center gap-3', className)}>
			<UserDisplayBody profile={profile} showEmail={showEmail} nameSuffix={nameSuffix} interactive={false} />
		</div>
	);
}

/**
 * Interactive user chip. With `profile.user_id`, opens person peek via PersonProfileProvider.
 * Without `user_id`, renders as static. `to` / `onClick` remain rare escape hatches.
 */
export function UserDisplay({
	profile,
	kind,
	showEmail = false,
	nameSuffix,
	className,
	to,
	onClick,
}: UserDisplayProps) {
	const { openPersonProfile } = usePersonProfile();
	const userId = profile.user_id ?? null;

	if (!userId && !to && !onClick) {
		return (
			<UserDisplayStatic profile={profile} showEmail={showEmail} nameSuffix={nameSuffix} className={className} />
		);
	}

	const layoutClass = cn('flex min-w-0 items-center gap-3', className);
	const body = <UserDisplayBody profile={profile} showEmail={showEmail} nameSuffix={nameSuffix} interactive />;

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

	return (
		<button
			type="button"
			onClick={(e) => {
				e.stopPropagation();
				if (!userId) return;
				openPersonProfile({ kind, userId, initialUser: profile });
			}}
			className={cn(layoutClass, interactiveClassName)}
		>
			{body}
		</button>
	);
}
