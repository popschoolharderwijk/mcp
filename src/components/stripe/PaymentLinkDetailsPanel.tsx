import { AgreementOverviewSummary } from '@/components/agreements/AgreementOverviewSummary';
import { StandaloneCenteredPage } from '@/components/auth/StandalonePageLayout';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { SubmitButton } from '@/components/ui/submit-button';
import {
	buildPaymentLinkAgreementView,
	buildPaymentLinkCalculationRows,
	buildPaymentLinkOpeningCalculationRows,
	formatCentsNl,
	type PaymentLinkCalculationRow,
	type PaymentLinkInfo,
	type PaymentLinkPreview,
	resolveFirstMonthAmountRow,
	resolveOpeningCalculationHeading,
} from '@/lib/stripe/paymentLinkPageHelpers';
import { cn } from '@/lib/utils';

interface Props {
	info: PaymentLinkInfo;
	loading: boolean;
	error: string | null;
	onStart: () => void;
}

type AmountRow = {
	label: string;
	amountCents: number;
	emphasize?: boolean;
	isSumTotal?: boolean;
};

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

function PaySectionHeading(props: { id: string; children: string; emphasize?: boolean }) {
	return (
		<h2
			id={props.id}
			className={cn('text-foreground', props.emphasize ? 'font-semibold text-base' : 'font-medium text-sm')}
		>
			{props.children}
		</h2>
	);
}

function PayQuietAmountRow(props: { row: AmountRow }) {
	return (
		<div className="flex items-start justify-between gap-4">
			<dt className="min-w-0 text-muted-foreground">{props.row.label}</dt>
			<dd
				className={
					props.row.emphasize
						? 'shrink-0 font-semibold tabular-nums text-foreground'
						: 'shrink-0 tabular-nums text-foreground'
				}
			>
				{formatCentsNl(props.row.amountCents)}
			</dd>
		</div>
	);
}

function PayProminentAmountRow(props: { row: AmountRow }) {
	return (
		<div className="flex items-start justify-between gap-4">
			<dt className="min-w-0 text-foreground">{props.row.label}</dt>
			<dd className="shrink-0 font-semibold text-base tabular-nums text-foreground">
				{formatCentsNl(props.row.amountCents)}
			</dd>
		</div>
	);
}

function PaySumTotalAmountRow(props: { row: AmountRow }) {
	return (
		<div className="space-y-1">
			<div className="flex items-center justify-end gap-1.5 pt-1" aria-hidden="true">
				<span className="font-semibold text-foreground text-sm leading-none">+</span>
				<span className="h-0.5 w-20 bg-foreground" />
			</div>
			<div className="flex items-start justify-between gap-4">
				<dt className="min-w-0 font-semibold text-foreground">{props.row.label}</dt>
				<dd className="shrink-0 font-semibold tabular-nums text-foreground">
					{formatCentsNl(props.row.amountCents)}
				</dd>
			</div>
		</div>
	);
}

function renderAmountRow(row: AmountRow, prominent: boolean) {
	if (row.isSumTotal) return <PaySumTotalAmountRow key={row.label} row={row} />;
	if (prominent) return <PayProminentAmountRow key={row.label} row={row} />;
	return <PayQuietAmountRow key={row.label} row={row} />;
}

function PayAmountTable(props: { rows: AmountRow[]; prominent?: boolean }) {
	const prominent = props.prominent === true;
	return <dl className="space-y-2 text-sm">{props.rows.map((row) => renderAmountRow(row, prominent))}</dl>;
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

function payableAmountRows(preview: PaymentLinkPreview): AmountRow[] {
	const rows: AmountRow[] = [{ label: 'Maandelijks lesbedrag', amountCents: preview.monthlyCents, emphasize: true }];
	if (preview.catchUp && preview.catchUpCents != null) {
		rows.push({ label: 'Eenmalige inhaalfactuur', amountCents: preview.catchUpCents });
	}
	const firstMonthRow = resolveFirstMonthAmountRow(preview);
	if (firstMonthRow) rows.push(firstMonthRow);
	return rows;
}

function PaymentLinkAmountsSection({ preview }: { preview: PaymentLinkPreview }) {
	return (
		<section
			className="space-y-3 rounded-lg border border-border bg-muted/50 p-4 shadow-sm"
			aria-labelledby="pay-amounts-heading"
		>
			<PaySectionHeading id="pay-amounts-heading" emphasize>
				Te betalen bedragen
			</PaySectionHeading>
			<PayAmountTable rows={payableAmountRows(preview)} prominent />
		</section>
	);
}

function calculationRowsFromFormulas(rows: PaymentLinkCalculationRow[]): AmountRow[] {
	return rows.map((row) => ({
		label: row.formula,
		amountCents: row.amountCents,
		isSumTotal: row.isSumTotal,
	}));
}

function PaymentLinkCalculationSection(props: {
	headingId: string;
	heading: string;
	rows: PaymentLinkCalculationRow[];
}) {
	if (props.rows.length === 0) return null;
	return (
		<section className="space-y-3" aria-labelledby={props.headingId}>
			<PaySectionHeading id={props.headingId}>{props.heading}</PaySectionHeading>
			<PayAmountTable rows={calculationRowsFromFormulas(props.rows)} />
		</section>
	);
}

function PaymentLinkBillingColumn({ preview }: { preview: PaymentLinkPreview }) {
	const monthlyRows = buildPaymentLinkCalculationRows(preview);
	const openingRows = buildPaymentLinkOpeningCalculationRows(preview);
	return (
		<div className="space-y-6">
			<PaymentLinkCalculationSection
				headingId="pay-calculation-heading"
				heading="Berekening"
				rows={monthlyRows}
			/>
			{monthlyRows.length > 0 && openingRows.length > 0 ? <Separator /> : null}
			<PaymentLinkCalculationSection
				headingId="pay-opening-calculation-heading"
				heading={resolveOpeningCalculationHeading(preview)}
				rows={openingRows}
			/>
			<PaymentLinkAmountsSection preview={preview} />
		</div>
	);
}

function PaymentLinkDetailsBody(props: { info: PaymentLinkInfo; preview: PaymentLinkPreview | undefined }) {
	if (!props.preview) {
		return <PaymentLinkAgreementSection info={props.info} />;
	}
	return (
		<div className="grid gap-6 md:grid-cols-[minmax(0,1.15fr)_minmax(16rem,0.85fr)] md:items-start md:gap-0">
			<div className="min-w-0 md:pr-8">
				<PaymentLinkAgreementSection info={props.info} />
			</div>
			<div className="min-w-0 border-border border-t pt-6 md:border-t-0 md:border-l md:pt-0 md:pl-8">
				<PaymentLinkBillingColumn preview={props.preview} />
			</div>
		</div>
	);
}

export function PaymentLinkDetailsPanel({ info, loading, error, onStart }: Props) {
	return (
		<div className="flex min-h-screen items-center justify-center p-4">
			<Card className="w-full max-w-4xl">
				<CardHeader>
					<h1 className="font-semibold text-2xl leading-none tracking-tight">Stripe machtiging afgeven</h1>
				</CardHeader>
				<CardContent className="space-y-6 text-sm">
					<PaymentLinkDetailsBody info={info} preview={info.preview} />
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
