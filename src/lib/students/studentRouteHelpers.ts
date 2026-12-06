/** Path segments under `/students/` that are list pages, not a student user id. */
const STUDENTS_COLLECTION_SEGMENTS = new Set(['my-students']);

/** True for `/students/:userId` and `/students/:userId/:tab`, not collection routes. */
export function isStudentDetailPath(pathname: string): boolean {
	const match = /^\/students\/([^/]+)(?:\/[^/]+)?$/.exec(pathname);
	const segment = match?.[1];
	if (!segment) return false;
	return !STUDENTS_COLLECTION_SEGMENTS.has(segment);
}
