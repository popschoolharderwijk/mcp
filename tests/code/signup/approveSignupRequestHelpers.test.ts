import { describe, expect, it } from 'bun:test';
import {
	buildApproveSignupSuccessPayload,
	resolveApproveSignupStatus,
} from '../../../supabase/functions/approve-signup-request/approveSignupRequestHelpers';

const STUDENT_ID = '33333333-3333-3333-3333-333333333333';
const AGREEMENT_ID = '44444444-4444-4444-4444-444444444444';

describe('resolveApproveSignupStatus', () => {
	it('returns agreement_created when a seated agreement id exists', () => {
		expect(resolveApproveSignupStatus(AGREEMENT_ID)).toBe('agreement_created');
	});

	it('returns pending when no agreement was created', () => {
		expect(resolveApproveSignupStatus(null)).toBe('pending');
	});
});

describe('buildApproveSignupSuccessPayload', () => {
	it('builds the approve signup success payload for a seated class', () => {
		expect(
			buildApproveSignupSuccessPayload({
				studentUserId: STUDENT_ID,
				createdAgreementId: AGREEMENT_ID,
			}),
		).toEqual({
			student_user_id: STUDENT_ID,
			created_agreement_id: AGREEMENT_ID,
			status: 'agreement_created',
		});
	});

	it('builds the approve signup success payload when seating did not create an agreement', () => {
		expect(
			buildApproveSignupSuccessPayload({
				studentUserId: STUDENT_ID,
				createdAgreementId: null,
			}),
		).toEqual({
			student_user_id: STUDENT_ID,
			created_agreement_id: null,
			status: 'pending',
		});
	});
});
