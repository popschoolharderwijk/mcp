import { describe, expect, it } from 'bun:test';
import {
	updateOptionModalDuration,
	updateOptionModalFrequency,
	updateOptionModalPriceAdult,
	updateOptionModalPriceYouth,
} from '../../../src/pages/lesson-type-info/optionModalFormHelpers';

const baseForm = {
	duration_minutes: '45',
	frequency: 'weekly' as const,
	price_youth: '20',
	price_adult: '25',
};

describe('updateOptionModalDuration', () => {
	it('updates duration minutes', () => {
		expect(updateOptionModalDuration(baseForm, '60')).toEqual({ ...baseForm, duration_minutes: '60' });
	});
});

describe('updateOptionModalFrequency', () => {
	it('updates frequency', () => {
		expect(updateOptionModalFrequency(baseForm, 'biweekly')).toEqual({ ...baseForm, frequency: 'biweekly' });
	});
});

describe('updateOptionModalPriceYouth', () => {
	it('updates youth price', () => {
		expect(updateOptionModalPriceYouth(baseForm, '22')).toEqual({
			...baseForm,
			price_youth: '22',
		});
	});
});

describe('updateOptionModalPriceAdult', () => {
	it('updates adult price', () => {
		expect(updateOptionModalPriceAdult(baseForm, '30')).toEqual({
			...baseForm,
			price_adult: '30',
		});
	});
});
