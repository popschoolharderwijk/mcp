import { describe, expect, it } from 'bun:test';
import {
	publicSignupHasOfferingStep,
	resolvePublicSignupRenderStep,
} from '../../../src/pages/public-signup/publicSignupStepSwitchHelpers';

describe('publicSignupHasOfferingStep', () => {
	it('skips the offering step when the subject has a single active offering', () => {
		expect(publicSignupHasOfferingStep(1)).toBe(false);
	});

	it('shows the offering step when the subject has more than one active offering', () => {
		expect(publicSignupHasOfferingStep(2)).toBe(true);
	});
});

describe('resolvePublicSignupRenderStep', () => {
	it('returns the lesson-type step first', () => {
		expect(resolvePublicSignupRenderStep(1, false, false)).toBe('lesson-type');
	});

	it('returns null for later steps when no lesson type is selected', () => {
		expect(resolvePublicSignupRenderStep(2, false, false)).toBeNull();
	});

	it('uses choice as step 2 when the offering step is skipped', () => {
		expect(resolvePublicSignupRenderStep(2, true, false)).toBe('choice');
	});

	it('uses offering as step 2 when more than one offering exists', () => {
		expect(resolvePublicSignupRenderStep(2, true, true)).toBe('offering');
	});
});
