type ToastErrorLike = {
	id: string | number;
	type?: string;
	title?: unknown;
	description?: unknown;
};

/** Log each Sonner error toast once (string title/description only). */
export function logNewErrorToasts(
	loggedIds: Set<string | number>,
	toasts: ReadonlyArray<ToastErrorLike>,
	logError: (...args: unknown[]) => void = console.error,
): void {
	for (const toast of toasts) {
		if (toast.type !== 'error' || loggedIds.has(toast.id)) continue;
		loggedIds.add(toast.id);
		const title = typeof toast.title === 'string' ? toast.title : 'Toast error';
		if (typeof toast.description === 'string') {
			logError(title, toast.description);
			continue;
		}
		logError(title);
	}
}
