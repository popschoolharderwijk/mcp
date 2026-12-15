import { useState } from 'react';
import { LuCreditCard, LuMail, LuTags } from 'react-icons/lu';
import { toast } from 'sonner';
import { StripeButton } from '@/components/stripe/StripeButton';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusIndicator } from '@/components/ui/status-indicator';
import { useResendPaymentInvite } from '@/hooks/useResendPaymentInvite';
import { useSubscription } from '@/hooks/useSubscription';
import { supabase } from '@/integrations/supabase/client';
import { formatDbDateToUi } from '@/lib/date/date-format';
import {
	buildSubscriptionActionBody,
	isPortalActionDisabled,
	isRebuildActionDisabled,
	resolveSubscriptionActionOutcome,
	resolveSubscriptionStatusIndicator,
	SUBSCRIPTION_ACTION_FUNCTIONS,
	type SubscriptionAction,
	shouldShowResendAction,
	shouldShowResendInvitation,
	subscriptionInviteSentDay,
	subscriptionPeriodEndDay,
} from '@/lib/subscriptions/subscriptionCardHelpers';
import type { SubscriptionRow } from '@/types/subscriptions';

interface SubscriptionCardProps {
	lessonAgreementId: string;
	studentUserId: string;
	allowStaffActions?: boolean;
}

function StatusLine(props: { awaitingMandate: boolean; status: string | null | undefined }) {
	if (props.awaitingMandate) {
		return (
			<div className="flex items-center gap-2">
				<span className="text-muted-foreground">Status:</span>
				<StatusIndicator tone="warning" label="Wacht op machtiging" />
			</div>
		);
	}
	const indicator = resolveSubscriptionStatusIndicator(props.status);
	return (
		<div className="flex items-center gap-2">
			<span className="text-muted-foreground">Status:</span>
			{indicator ? (
				<StatusIndicator tone={indicator.tone} label={indicator.label} />
			) : (
				<span>Nog geen abonnement</span>
			)}
		</div>
	);
}

function PeriodEndLine({ periodEnd }: { periodEnd: string | null }) {
	if (!periodEnd) return null;
	return <p className="text-muted-foreground">Huidige periode tot {formatDbDateToUi(periodEnd)}</p>;
}

function InviteSentLine({ inviteDay }: { inviteDay: string | null }) {
	if (!inviteDay) return null;
	return <p className="text-muted-foreground">Uitnodiging laatst verstuurd op {formatDbDateToUi(inviteDay)}</p>;
}

function SubscriptionDetails(props: {
	awaitingMandate: boolean;
	lastInviteAt: string | null;
	subscription: SubscriptionRow | null;
}) {
	return (
		<div className="space-y-1 text-sm">
			<StatusLine awaitingMandate={props.awaitingMandate} status={props.subscription?.status} />
			<PeriodEndLine periodEnd={subscriptionPeriodEndDay(props.subscription)} />
			<InviteSentLine inviteDay={subscriptionInviteSentDay(props.lastInviteAt, props.awaitingMandate)} />
		</div>
	);
}

function ResendInviteButton(props: {
	visible: boolean;
	busy: boolean;
	label: string;
	onAction: (a: SubscriptionAction) => void | Promise<void>;
}) {
	if (!props.visible) return null;
	return (
		<Button onClick={() => void props.onAction('send-invite')} disabled={props.busy}>
			<LuMail className="mr-1.5 h-4 w-4" /> {props.label}
		</Button>
	);
}

function resendInviteLabel(subscription: SubscriptionRow | null): string {
	if (subscription?.status === 'canceled') return 'Opnieuw aanbieden';
	return 'Opnieuw versturen';
}

function StaffRateSyncButtons(props: {
	busy: boolean;
	subscription: SubscriptionRow | null;
	onAction: (action: SubscriptionAction) => void | Promise<void>;
}) {
	return (
		<>
			<Button
				variant="outline"
				onClick={() => void props.onAction('rebuild')}
				disabled={isRebuildActionDisabled(props.busy, props.subscription)}
			>
				<LuTags className="mr-1.5 h-4 w-4" /> Pas nieuwe tarieven toe
			</Button>
			<StripeButton disabled={props.busy} onClick={() => props.onAction('sync')}>
				Synchroniseer
			</StripeButton>
		</>
	);
}

function CustomerPortalButton(props: {
	busy: boolean;
	subscription: SubscriptionRow | null;
	resolvePortalHref: () => Promise<string | null>;
}) {
	return (
		<StripeButton
			disabled={isPortalActionDisabled(props.busy, props.subscription)}
			resolveHref={props.resolvePortalHref}
		>
			Klantportaal
		</StripeButton>
	);
}

function StudentSubscriptionActions(props: {
	loading: boolean;
	busy: boolean;
	subscription: SubscriptionRow | null;
	resolvePayHref: () => Promise<string | null>;
	resolvePortalHref: () => Promise<string | null>;
}) {
	if (props.loading) return null;
	if (shouldShowResendInvitation(props.subscription)) {
		return (
			<div className="flex flex-wrap gap-2">
				<StripeButton disabled={props.busy} resolveHref={props.resolvePayHref}>
					Open betaalscherm
				</StripeButton>
			</div>
		);
	}
	if (!props.subscription) return null;
	return (
		<div className="flex flex-wrap gap-2">
			<CustomerPortalButton
				busy={props.busy}
				subscription={props.subscription}
				resolvePortalHref={props.resolvePortalHref}
			/>
		</div>
	);
}

function SubscriptionActions(props: {
	loading: boolean;
	busy: boolean;
	subscription: SubscriptionRow | null;
	allowStaffActions: boolean;
	onAction: (action: SubscriptionAction) => void | Promise<void>;
	resolvePayHref: () => Promise<string | null>;
	resolvePortalHref: () => Promise<string | null>;
}) {
	if (!props.allowStaffActions) {
		return (
			<StudentSubscriptionActions
				loading={props.loading}
				busy={props.busy}
				subscription={props.subscription}
				resolvePayHref={props.resolvePayHref}
				resolvePortalHref={props.resolvePortalHref}
			/>
		);
	}

	return (
		<div className="flex flex-wrap gap-2">
			<ResendInviteButton
				visible={shouldShowResendAction(props.loading, props.subscription)}
				busy={props.busy}
				label={resendInviteLabel(props.subscription)}
				onAction={props.onAction}
			/>
			<CustomerPortalButton
				busy={props.busy}
				subscription={props.subscription}
				resolvePortalHref={props.resolvePortalHref}
			/>
			<StaffRateSyncButtons busy={props.busy} subscription={props.subscription} onAction={props.onAction} />
		</div>
	);
}

async function resolveCustomerPortalHref(studentUserId: string): Promise<string | null> {
	const { data, error } = await supabase.functions.invoke(SUBSCRIPTION_ACTION_FUNCTIONS['open-portal'], {
		body: buildSubscriptionActionBody('open-portal', '', studentUserId, window.location.href),
	});
	const outcome = await resolveSubscriptionActionOutcome('open-portal', data, error);
	if (outcome.kind === 'error') {
		toast.error(outcome.message);
		return null;
	}
	if (outcome.kind !== 'portal') return null;
	return outcome.url;
}

async function executeSubscriptionAction(
	action: SubscriptionAction,
	lessonAgreementId: string,
	studentUserId: string,
	refresh: () => void,
): Promise<void> {
	const { data, error } = await supabase.functions.invoke(SUBSCRIPTION_ACTION_FUNCTIONS[action], {
		body: buildSubscriptionActionBody(action, lessonAgreementId, studentUserId, window.location.href),
	});
	const outcome = await resolveSubscriptionActionOutcome(action, data, error);
	if (outcome.kind === 'error') {
		toast.error(outcome.message);
		return;
	}
	if (outcome.kind !== 'success') return;
	toast.success(outcome.message);
	refresh();
}

/** Stripe subscription status and actions for one agreement. */
export function SubscriptionCard({
	lessonAgreementId,
	studentUserId,
	allowStaffActions = true,
}: SubscriptionCardProps) {
	const { subscription, lastInviteAt, awaitingMandate, loading, refresh } = useSubscription(lessonAgreementId);
	const [busy, setBusy] = useState<SubscriptionAction | null>(null);
	const { busyId, openPayPage } = useResendPaymentInvite();

	const runAction = async (action: SubscriptionAction) => {
		setBusy(action);
		await executeSubscriptionAction(action, lessonAgreementId, studentUserId, () => void refresh());
		setBusy(null);
	};

	const resolvePortalHref = async () => {
		setBusy('open-portal');
		const url = await resolveCustomerPortalHref(studentUserId);
		setBusy(null);
		return url;
	};

	return (
		<Card className="mt-6 max-w-2xl">
			<CardHeader>
				<CardTitle className="flex items-center gap-2 text-base">
					<LuCreditCard className="h-4 w-4" /> Abonnement via Stripe
				</CardTitle>
				<CardDescription>
					Status van de machtiging en maandelijkse incasso voor deze overeenkomst.
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-4">
				{loading ? (
					<p className="text-sm text-muted-foreground">Laden...</p>
				) : (
					<SubscriptionDetails
						awaitingMandate={awaitingMandate}
						lastInviteAt={lastInviteAt}
						subscription={subscription}
					/>
				)}
				<SubscriptionActions
					loading={loading}
					busy={busy !== null || busyId !== null}
					subscription={subscription}
					allowStaffActions={allowStaffActions}
					onAction={runAction}
					resolvePayHref={() => openPayPage(lessonAgreementId)}
					resolvePortalHref={resolvePortalHref}
				/>
			</CardContent>
		</Card>
	);
}
