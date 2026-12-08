import { useEffect, useRef } from 'react';
import { Toaster, useSonner } from 'sonner';
import { useTheme } from '@/components/ThemeProvider';

type ToastErrorLike = {
	id: string | number;
	type?: string;
	title?: unknown;
	description?: unknown;
};

function errorToastLogArgs(toast: ToastErrorLike): unknown[] {
	const title = typeof toast.title === 'string' ? toast.title : 'Toast error';
	return typeof toast.description === 'string' ? [title, toast.description] : [title];
}

/** Log each Sonner error toast once (string title/description only). */
function logNewErrorToasts(
	loggedIds: Set<string | number>,
	toasts: ReadonlyArray<ToastErrorLike>,
	logError: (...args: unknown[]) => void = console.error,
): void {
	for (const toast of toasts) {
		if (toast.type !== 'error' || loggedIds.has(toast.id)) continue;
		loggedIds.add(toast.id);
		logError(...errorToastLogArgs(toast));
	}
}

function ToastErrorConsoleLogger() {
	const { toasts } = useSonner();
	const loggedIds = useRef(new Set<string | number>());

	useEffect(() => {
		logNewErrorToasts(loggedIds.current, toasts);
	}, [toasts]);

	return null;
}

export function ThemedToaster() {
	const { resolvedTheme } = useTheme();
	return (
		<>
			<ToastErrorConsoleLogger />
			<Toaster theme={resolvedTheme} />
		</>
	);
}
