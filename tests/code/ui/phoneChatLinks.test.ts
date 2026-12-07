import { describe, expect, it } from 'bun:test';
import {
	buildSignalChatUrl,
	buildWhatsAppChatUrl,
	phoneDigitsOnly,
	toNetherlandsInternationalDigits,
} from '../../../src/components/ui/phone-chat-links';

describe('phoneDigitsOnly', () => {
	it('strips non-digits from spaced and dashed numbers', () => {
		expect(phoneDigitsOnly('06-1234 5678')).toBe('0612345678');
	});

	it('returns an empty string for nullish input', () => {
		expect(phoneDigitsOnly(null)).toBe('');
		expect(phoneDigitsOnly(undefined)).toBe('');
	});
});

describe('toNetherlandsInternationalDigits', () => {
	it('maps a valid NL national number to E.164 digits without plus', () => {
		expect(toNetherlandsInternationalDigits('0612345678')).toBe('31612345678');
	});

	it('rejects already-international, wrong-length, and non-0 numbers', () => {
		expect(toNetherlandsInternationalDigits('31612345678')).toBeNull();
		expect(toNetherlandsInternationalDigits('061234567')).toBeNull();
		expect(toNetherlandsInternationalDigits('06123456789')).toBeNull();
		expect(toNetherlandsInternationalDigits('1612345678')).toBeNull();
	});
});

describe('chat deep-link builders', () => {
	it('builds WhatsApp and Signal URLs for a valid NL number', () => {
		const digits = phoneDigitsOnly('06-12345678');
		expect(buildWhatsAppChatUrl(digits)).toBe('https://wa.me/31612345678');
		expect(buildSignalChatUrl(digits)).toBe('https://signal.me/#p/+31612345678');
	});

	it('returns null chat URLs for invalid input including +31 form', () => {
		expect(buildWhatsAppChatUrl(phoneDigitsOnly('+31612345678'))).toBeNull();
		expect(buildSignalChatUrl(phoneDigitsOnly('+31612345678'))).toBeNull();
		expect(buildWhatsAppChatUrl('')).toBeNull();
		expect(buildSignalChatUrl('')).toBeNull();
	});
});
