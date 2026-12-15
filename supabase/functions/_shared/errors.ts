export function getSafeErrorMessage(err: unknown, fallback = 'Onverwachte fout'): string {
	if (err instanceof Error) {
		// Error.message may include a trailing stack; use the first line only.
		return err.message.split('\n')[0];
	}
	return fallback;
}
