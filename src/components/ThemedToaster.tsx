import { useEffect, useRef } from 'react';
import { Toaster, useSonner } from 'sonner';
import { useTheme } from '@/components/ThemeProvider';
import { logNewErrorToasts } from '@/lib/toast/toastErrorConsoleHelpers';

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
