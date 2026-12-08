import type { ReactNode } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { getDisplayName } from '@/lib/display-name';
import { getUserInitials } from '@/lib/user-initials';
import type { UserOptional } from '@/types/users';

interface UserPageHeaderProps {
	/** Profile used for display name, initials, and avatar. */
	profile: UserOptional;
	/** Heading above the subtitle (defaults to the profile display name). */
	title?: ReactNode;
	/** Line below the name (defaults to email when present). */
	subtitle?: ReactNode;
	/** Small badge overlaid on the bottom-right of the avatar (e.g. lesson-type icon). */
	avatarBadge?: ReactNode;
	/** Optional action buttons on the right. */
	actions?: ReactNode;
}

/** Person end-page header: large avatar + name (+ optional subtitle/actions). */
export function UserPageHeader({ profile, title, subtitle, avatarBadge, actions }: UserPageHeaderProps) {
	const displayName = getDisplayName(profile);
	const initials = getUserInitials(profile);
	const heading = title ?? displayName;
	const line = subtitle ?? profile.email;

	return (
		<div className="flex shrink-0 items-center justify-between gap-4">
			<div className="flex min-w-0 items-center gap-4">
				<div className="relative shrink-0">
					<Avatar className="h-16 w-16">
						<AvatarImage src={profile.avatar_url ?? undefined} alt={displayName} />
						<AvatarFallback className="bg-primary/10 text-primary text-xl font-medium">
							{initials}
						</AvatarFallback>
					</Avatar>
					{avatarBadge != null ? (
						<div className="pointer-events-none absolute -bottom-0.5 -right-0.5" aria-hidden="true">
							{avatarBadge}
						</div>
					) : null}
				</div>
				<div className="min-w-0">
					{/* truncate overflow clips to the padding box; pb/-mb keep descenders visible over the subtitle */}
					<h1 className="relative z-10 truncate pb-[0.2em] -mb-[0.2em] text-2xl font-semibold leading-none tracking-tight">
						{heading}
					</h1>
					{line != null && line !== '' && (
						<p className="truncate text-sm text-muted-foreground mt-1">{line}</p>
					)}
				</div>
			</div>
			{actions != null && <div className="flex items-center gap-2">{actions}</div>}
		</div>
	);
}
