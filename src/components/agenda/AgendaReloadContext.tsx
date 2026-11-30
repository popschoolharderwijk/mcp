import { createContext, useContext } from 'react';

interface AgendaReloadContextValue {
	reloading: boolean;
	reload: () => void;
}

const AgendaReloadContext = createContext<AgendaReloadContextValue | null>(null);

export function useAgendaReload(): AgendaReloadContextValue | null {
	return useContext(AgendaReloadContext);
}

export const AgendaReloadProvider = AgendaReloadContext.Provider;
