import { StatusIndicator } from '@/components/ui/status-indicator';
import { resolvePaymentInviteSentStatus } from '@/lib/subscriptions/awaitingMandateHelpers';

interface PaymentInviteSentIndicatorProps {
	lastSentAt: string | null | undefined;
	className?: string;
}

/** Shared status chip for payment-invite send state (table + mandate dialog). */
export function PaymentInviteSentIndicator({ lastSentAt, className }: PaymentInviteSentIndicatorProps) {
	const status = resolvePaymentInviteSentStatus(lastSentAt);
	return <StatusIndicator tone={status.tone} label={status.label} className={className} />;
}
