import { afterEach, describe, expect, it, vi } from 'vitest';

import { toDecimalString, toPercentString } from './number';

describe('number', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    describe('toDecimalString', () => {
        it('formats with the locale defaults when no options are given', () => {
            expect(toDecimalString(1234.5, 'en-US')).toBe('1,234.5');
            expect(toDecimalString(1234.5, 'de-DE')).toBe('1.234,5');
        });

        it('passes the options through to Intl', () => {
            expect(toDecimalString(1.23456, 'en-US', { maximumFractionDigits: 2 })).toBe('1.23');
            expect(toDecimalString(1.5, 'en-US', { minimumFractionDigits: 3 })).toBe('1.500');
            expect(toDecimalString(1.5, 'en-US', { maximumFractionDigits: 0 })).toBe('2');
        });

        it('falls back to toString without Intl and ignores the options', () => {
            vi.stubGlobal('Intl', undefined);

            expect(toDecimalString(1234.5, 'en-US')).toBe('1234.5');
            expect(toDecimalString(1.23456, 'en-US', { maximumFractionDigits: 2 })).toBe('1.23456');
            expect(toDecimalString(1.5, 'en-US', { minimumFractionDigits: 3 })).toBe('1.5');
        });
    });

    describe('toPercentString', () => {
        it('returns an empty string for null and undefined', () => {
            expect(toPercentString(null, 'en-US')).toBe('');
            expect(toPercentString(undefined, 'en-US')).toBe('');
        });

        it('shows no decimals by default', () => {
            expect(toPercentString(0.4257, 'en-US')).toBe('43%');
            expect(toPercentString(0, 'en-US')).toBe('0%');
        });

        it('honours the maximum fraction digits', () => {
            expect(toPercentString(0.4257, 'en-US', 1)).toBe('42.6%');
        });

        it('falls back to a plain percentage without Intl', () => {
            vi.stubGlobal('Intl', undefined);

            expect(toPercentString(0.4257, 'en-US')).toBe('43%');
            expect(toPercentString(0.4257, 'en-US', 0)).toBe('43%');
            expect(toPercentString(0.4257, 'en-US', 1)).toBe('42.6%');
            expect(toPercentString(null, 'en-US')).toBe('');
        });
    });
});
