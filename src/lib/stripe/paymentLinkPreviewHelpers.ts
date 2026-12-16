/** Shared /pay preview amount shape (edge payload + client display). */

export interface PaymentLinkPreviewAmounts {
	monthlyCents: number;
	yearlyCents: number;
	/** Billable lessons in the school year (from lesson weeks × frequency). */
	lessonsCount: number;
	pricePerLessonCents: number;
	/** Months the yearly amount is spread over (school-year gap months excluded). */
	billingMonths: number;
	catchUp: boolean;
	catchUpCents: number | null;
	catchUpFromMonth: string | null;
	catchUpToMonth: string | null;
	/** Number of positive catch-up invoice lines. */
	catchUpMonths: number | null;
	/** Start-month pro-rata (lesson mindering); true even when amount is €0. */
	proRata: boolean;
	proRataCents: number | null;
	missedLessons: number | null;
	/** Standalone first_month opening (not folded into catch-up). */
	firstMonth: boolean;
}
