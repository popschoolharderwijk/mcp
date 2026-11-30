import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react';
import { PersonProfileDialog, type PersonProfileKind } from '@/components/profile/PersonProfileDialog';
import type { UserOptional } from '@/types/users';

export interface OpenPersonProfileParams {
	kind: PersonProfileKind;
	userId: string;
	initialUser?: UserOptional;
}

interface PersonProfileContextValue {
	openPersonProfile: (params: OpenPersonProfileParams) => void;
	closePersonProfile: () => void;
}

const PersonProfileContext = createContext<PersonProfileContextValue | null>(null);

export function usePersonProfile(): PersonProfileContextValue {
	const ctx = useContext(PersonProfileContext);
	if (!ctx) throw new Error('usePersonProfile must be used within PersonProfileProvider');
	return ctx;
}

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
