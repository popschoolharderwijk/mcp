import { createContext, useContext } from 'react';
import type { UserOptional } from '@/types/users';

export type PersonProfileKind = 'student' | 'teacher' | 'user';

export interface OpenPersonProfileParams {
	kind: PersonProfileKind;
	userId: string;
	initialUser?: UserOptional;
}

interface PersonProfileContextValue {
	openPersonProfile: (params: OpenPersonProfileParams) => void;
	closePersonProfile: () => void;
}

export const PersonProfileContext = createContext<PersonProfileContextValue | null>(null);

export function usePersonProfile(): PersonProfileContextValue {
	const ctx = useContext(PersonProfileContext);
	if (!ctx) throw new Error('usePersonProfile must be used within PersonProfileProvider');
	return ctx;
}
