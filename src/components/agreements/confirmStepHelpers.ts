export function formatLessonPrice(price: number | null | undefined): string {
	if (price == null) return '-';
	return `€ ${Number(price).toLocaleString('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} per les`;
}
