/** Clamped notes cell for overview tables (empty → em dash). */
export function NotesClampCell({ notes }: { notes: string | null | undefined }) {
	if (!notes) {
		return <span className="text-sm text-muted-foreground">—</span>;
	}
	return <span className="text-sm line-clamp-2 max-w-xs whitespace-pre-wrap">{notes}</span>;
}
