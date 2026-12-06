/** Unwrap PostgREST embedded relation that may arrive as object, one-element array, or null. */
export function unwrapRelation<T>(value: T | T[] | null | undefined): T | null {
	if (value == null) return null;
	return Array.isArray(value) ? (value[0] ?? null) : value;
}
