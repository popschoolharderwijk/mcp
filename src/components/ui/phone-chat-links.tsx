import type { ReactNode } from 'react';
import { FaWhatsapp } from 'react-icons/fa';
import { SiSignal } from 'react-icons/si';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

/** NL national 10-digit number → E.164 digits without +, e.g. 0612345678 → 31612345678. */
export function toNetherlandsInternationalDigits(phoneDigits: string): string | null {
	if (phoneDigits.length !== 10 || !phoneDigits.startsWith('0')) return null;
	return `31${phoneDigits.slice(1)}`;
}

export function buildWhatsAppChatUrl(phoneDigits: string): string | null {
	const international = toNetherlandsInternationalDigits(phoneDigits);
	return international ? `https://wa.me/${international}` : null;
}

export function buildSignalChatUrl(phoneDigits: string): string | null {
	const international = toNetherlandsInternationalDigits(phoneDigits);
	return international ? `https://signal.me/#p/+${international}` : null;
}

/** Digits only from a free-form phone string (strips spaces, dashes, etc.). */
export function phoneDigitsOnly(phoneNumber: string | null | undefined): string {
	return (phoneNumber ?? '').replace(/\D/g, '');
}

const chatLinkClassName =
	'inline-flex h-7 w-6 shrink-0 items-center justify-center rounded-sm text-primary transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';

function PhoneChatLink(props: { href: string; ariaLabel: string; tooltip: string; children: ReactNode }) {
	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<a
					href={props.href}
					target="_blank"
					rel="noopener noreferrer"
					aria-label={props.ariaLabel}
					className={chatLinkClassName}
				>
					{props.children}
				</a>
			</TooltipTrigger>
			<TooltipContent>
				<p>{props.tooltip}</p>
			</TooltipContent>
		</Tooltip>
	);
}

/** WhatsApp and Signal deep links for a Dutch 10-digit phone number; renders nothing when invalid. */
export function PhoneChatLinks({ phoneNumber }: { phoneNumber: string | null | undefined }) {
	const digits = phoneDigitsOnly(phoneNumber);
	const whatsAppUrl = buildWhatsAppChatUrl(digits);
	const signalUrl = buildSignalChatUrl(digits);
	if (!whatsAppUrl && !signalUrl) return null;

	return (
		<TooltipProvider>
			<span className="inline-flex items-center gap-0.5" data-tip-target="phone-chat-links">
				{whatsAppUrl ? (
					<PhoneChatLink href={whatsAppUrl} ariaLabel="WhatsApp openen" tooltip="Open in WhatsApp">
						<FaWhatsapp className="h-5 w-5" aria-hidden />
					</PhoneChatLink>
				) : null}
				{signalUrl ? (
					<PhoneChatLink href={signalUrl} ariaLabel="Signal openen" tooltip="Open in Signal">
						<SiSignal className="h-4 w-4" aria-hidden />
					</PhoneChatLink>
				) : null}
			</span>
		</TooltipProvider>
	);
}
