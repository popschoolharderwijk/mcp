import { AgreementOverviewSummary } from '@/components/agreements/AgreementOverviewSummary';
import { StandaloneCenteredPage } from '@/components/auth/StandalonePageLayout';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { SubmitButton } from '@/components/ui/submit-button';
import {
	buildCatchUpRangeHint,
	buildPaymentLinkAgreementView,
	buildPaymentLinkCalculationRows,
	formatCentsNl,
	type PaymentLinkCalculationRow,
	type PaymentLinkInfo,
	type PaymentLinkPreview,
} from '@/lib/stripe/paymentLinkPageHelpers';
import { cn } from '@/lib/utils';

interface Props {
	info: PaymentLinkInfo;
	loading: boolean;
	error: string | null;
	onStart: () => void;
}

export function PaymentLinkArrangedPanel({ justCompleted = false }: { justCompleted?: boolean }) {
	return (
		<StandaloneCenteredPage narrow>
			<h1 className="font-bold text-2xl">
				{justCompleted ? 'Je machtiging is geregeld' : 'Je machtiging is al geregeld'}
			</h1>
			<p className="text-muted-foreground">
				{justCompleted
					? 'Bedankt. Het lesgeld wordt maandelijks afgeschreven.'
					: 'Je hoeft niets meer te doen. Het lesgeld wordt maandelijks afgeschreven.'}
			</p>
		</StandaloneCenteredPage>
	);
}

export function PaymentLinkInvalidPanel() {
	return (
		<StandaloneCenteredPage narrow>
			<h1 className="font-bold text-2xl">Link ongeldig of verlopen</h1>
			<p className="text-muted-foreground">
				Vraag de school om een nieuwe betaallink, of gebruik hieronder “Stuur me een nieuwe link” als je het
				e-mailadres hebt waarmee je bent aangemeld.
			</p>
		</StandaloneCenteredPage>
	);
}

function PaySectionHeading({ id, children }: { id: string; children: string }) {
	return (
		<h2 id={id} className="font-medium text-foreground text-sm">
			{children}
		</h2>
	);
}

function AmountRow(props: { label: string; hint?: string | null; amountCents: number; emphasize?: boolean }) {
	return (
		<div className="flex items-start justify-between gap-4">
			<dt className="min-w-0 text-muted-foreground">
				<span className="block">{props.label}</span>
				{props.hint ? <span className="mt-0.5 block text-xs">{props.hint}</span> : null}
			</dt>
			<dd className={cn('shrink-0 tabular-nums text-foreground', props.emphasize && 'font-semibold')}>
				{formatCentsNl(props.amountCents)}
			</dd>
		</div>
	);
}

function PaymentLinkAgreementSection({ info }: { info: PaymentLinkInfo }) {
	const view = buildPaymentLinkAgreementView(info);
	return (
		<section className="space-y-3" aria-labelledby="pay-agreement-heading">
			<PaySectionHeading id="pay-agreement-heading">Overeenkomst</PaySectionHeading>
			<AgreementOverviewSummary
				student={view.student}
				lessonTypeLabel={view.lessonTypeLabel}
				pricePerLessonEuros={view.pricePerLessonEuros}
				ageTariffLabel={view.ageTariffLabel}
				periodLabel={view.periodLabel}
			/>
			{view.termText ? <p className="text-muted-foreground text-xs">{view.termText}</p> : null}
		</section>
	);
}

function PaymentLinkAmountsSection({ preview }: { preview: PaymentLinkPreview }) {
	const catchUpHint = buildCatchUpRangeHint(preview);
	return (
		<section className="space-y-3" aria-labelledby="pay-amounts-heading">
			<PaySectionHeading id="pay-amounts-heading">Bedragen</PaySectionHeading>
			<dl className="space-y-2 text-sm">
				<AmountRow label="Maandtermijn" amountCents={preview.monthlyCents} emphasize />
				{preview.catchUp && preview.catchUpCents != null ? (
					<AmountRow label="Inhaalfactuur" hint={catchUpHint} amountCents={preview.catchUpCents} />
				) : null}
			</dl>
		</section>
	);
}

function PaymentLinkCalculationSection({ rows }: { rows: PaymentLinkCalculationRow[] }) {
	if (rows.length === 0) return null;
	return (
		<section className="space-y-3" aria-labelledby="pay-calculation-heading">
			<PaySectionHeading id="pay-calculation-heading">Berekening</PaySectionHeading>
			<dl className="space-y-2 text-sm">
				{rows.map((row) => (
					<div key={row.formula} className="flex items-start justify-between gap-4">
						<dt className="min-w-0 text-muted-foreground">{row.formula}</dt>
						<dd className="shrink-0 tabular-nums text-foreground">{formatCentsNl(row.amountCents)}</dd>
					</div>
				))}
			</dl>
		</section>
	);
}

function PaymentLinkBillingColumn(props: {
	preview: PaymentLinkPreview;
	calculationRows: PaymentLinkCalculationRow[];
}) {
	return (
		<div className="space-y-6">
			{props.calculationRows.length > 0 ? (
				<>
					<PaymentLinkCalculationSection rows={props.calculationRows} />
					<Separator />
				</>
			) : null}
			<PaymentLinkAmountsSection preview={props.preview} />
		</div>
	);
}

export function PaymentLinkDetailsPanel({ info, loading, error, onStart }: Props) {
	const preview = info.preview;
	const calculationRows = preview ? buildPaymentLinkCalculationRows(preview) : [];
	return (
		<div className="flex min-h-screen items-center justify-center p-4">
			<Card className="w-full max-w-4xl">
				<CardHeader>
					<h1 className="font-semibold text-2xl leading-none tracking-tight">Stripe machtiging afgeven</h1>
				</CardHeader>
				<CardContent className="space-y-6 text-sm">
					{preview ? (
						<div className="grid gap-6 md:grid-cols-[minmax(0,1.15fr)_minmax(16rem,0.85fr)] md:items-start md:gap-0">
							<div className="min-w-0 md:pr-8">
								<PaymentLinkAgreementSection info={info} />
							</div>
							<div className="min-w-0 border-border border-t pt-6 md:border-t-0 md:border-l md:pt-0 md:pl-8">
								<PaymentLinkBillingColumn preview={preview} calculationRows={calculationRows} />
							</div>
						</div>
					) : (
						<PaymentLinkAgreementSection info={info} />
					)}
					<p className="text-muted-foreground">
						Je geeft de machtiging met iDEAL via je eigen bank. Daarna schrijven we het lesgeld maandelijks
						af (niet in augustus).
					</p>
					{error ? <p className="text-destructive">{error}</p> : null}
					<SubmitButton
						loading={loading}
						loadingLabel="Even geduld..."
						onClick={onStart}
						className="w-full md:w-auto"
					>
						Ga naar iDEAL
					</SubmitButton>
				</CardContent>
			</Card>
		</div>
	);
}
