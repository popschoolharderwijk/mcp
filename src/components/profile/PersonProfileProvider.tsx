import { type ReactNode, useCallback, useMemo, useState } from 'react';
import { PersonProfileDialog } from '@/components/profile/PersonProfileDialog';
import { type OpenPersonProfileParams, PersonProfileContext } from '@/components/profile/personProfileContext';

export function PersonProfileProvider({ children }: { children: ReactNode }) {
	const [target, setTarget] = useState<OpenPersonProfileParams | null>(null);

	const openPersonProfile = useCallback((params: OpenPersonProfileParams) => {
		setTarget(params);
	}, []);

	const closePersonProfile = useCallback(() => {
		setTarget(null);
	}, []);

	const value = useMemo(() => ({ openPersonProfile, closePersonProfile }), [openPersonProfile, closePersonProfile]);

	return (
		<PersonProfileContext.Provider value={value}>
			{children}
			{target ? (
				<PersonProfileDialog
					open
					onOpenChange={(open) => {
						if (!open) closePersonProfile();
					}}
					kind={target.kind}
					userId={target.userId}
					initialUser={target.initialUser}
				/>
			) : null}
		</PersonProfileContext.Provider>
	);
}
