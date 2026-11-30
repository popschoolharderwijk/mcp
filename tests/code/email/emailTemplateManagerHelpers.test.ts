import { describe, expect, it } from 'bun:test';
import {
	buildEmailTemplateRowsMap,
	mergeSavedEmailTemplateRow,
} from '../../../src/lib/email/emailTemplateManagerHelpers';

describe('buildEmailTemplateRowsMap', () => {
	it('indexes rows by event key', () => {
		expect(buildEmailTemplateRowsMap([{ event_key: 'signup', subject: 'Welkom', body_markdown: 'Hi' }])).toEqual({
			signup: { event_key: 'signup', subject: 'Welkom', body_markdown: 'Hi' },
		});
	});
});

describe('mergeSavedEmailTemplateRow', () => {
	it('merges editor state into the existing row', () => {
		expect(
			mergeSavedEmailTemplateRow(
				{ event_key: 'signup', subject: 'Old', body_markdown: 'Old' },
				{ subject: 'New', body_markdown: 'New' },
			),
		).toEqual({
			event_key: 'signup',
			subject: 'New',
			body_markdown: 'New',
		});
	});
});
