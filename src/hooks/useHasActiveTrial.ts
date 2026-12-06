import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';

function canQueryActiveTrial(
	user: { id: string } | null | undefined,
	isPrivileged: boolean,
	isTeacher: boolean,
): user is { id: string } {
	return user != null && !isPrivileged && !isTeacher;
}

/**
 * Whether the current student has at least one non-cancelled trial lesson.
 * Used to show/hide "Mijn proefles" in the sidebar.
 */
export function useHasActiveTrial(): { hasActiveTrial: boolean; isLoading: boolean } {
	const { user, isPrivileged, isTeacher } = useAuth();
	const [hasActiveTrial, setHasActiveTrial] = useState(false);
	const [isLoading, setIsLoading] = useState(true);

	useEffect(() => {
		if (!canQueryActiveTrial(user, isPrivileged, isTeacher)) {
			setHasActiveTrial(false);
			setIsLoading(false);
			return;
		}

		let cancelled = false;
		setIsLoading(true);

		void (async () => {
			const { data } = await supabase
				.from('trial_lessons')
				.select('id')
				.eq('student_user_id', user.id)
				.is('cancelled_at', null)
				.limit(1);
			if (cancelled) return;
			setHasActiveTrial((data?.length ?? 0) > 0);
			setIsLoading(false);
		})();

		return () => {
			cancelled = true;
		};
	}, [user, isPrivileged, isTeacher]);

	return { hasActiveTrial, isLoading };
}
