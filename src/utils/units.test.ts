import { beforeEach, describe, expect, it, vi } from 'vitest';

import { formatBitDepth, formatBitrate, formatChannels, formatFrameRate, formatPercent, formatSampleRate, formatUnit } from './units';

const strings: Record<string, string> = {
    ValueBitDepth: '{0}-bit',
    ValueBitrateKbps: '{0} kbps',
    ValueBitrateMbps: '{0} Mbps',
    ValueChannelCount: '{0} channels',
    ValueFrameRateFps: '{0} fps',
    ValueOneChannel: '1 channel',
    ValueSampleRateHz: '{0} Hz'
};

const mockGlobalize = vi.hoisted(() => ({
    locale: 'en-US'
}));

vi.mock('lib/globalize', () => ({
    default: {
        getCurrentDateTimeLocale: () => mockGlobalize.locale,
        translate: (key: string, ...args: string[]) => args.reduce(
            (text, arg, i) => text.split(`{${i}}`).join(arg),
            strings[key] ?? key
        )
    }
}));

describe('units', () => {
    beforeEach(() => {
        mockGlobalize.locale = 'en-US';
    });

    describe('formatUnit', () => {
        it('rounds to the maximum fraction digits', () => {
            expect(formatUnit('ValueFrameRateFps', 23.976_023, 2)).toBe('23.98 fps');
        });

        it('formats numbers for the current locale', () => {
            mockGlobalize.locale = 'fr-FR';
            // fr-FR groups thousands with a narrow no-break space
            expect(formatUnit('ValueSampleRateHz', 48000)).toBe('48 000 Hz');
        });
    });

    describe('formatBitrate', () => {
        it('uses Mbps from 1 Mbps upwards', () => {
            expect(formatBitrate(1_000_000)).toBe('1 Mbps');
            expect(formatBitrate(120_000_000)).toBe('120 Mbps');
            expect(formatBitrate(1_500_000)).toBe('1.5 Mbps');
        });

        it('uses kbps below 1 Mbps', () => {
            expect(formatBitrate(720_000)).toBe('720 kbps');
            expect(formatBitrate(999_999)).toBe('999 kbps');
        });

        it('limits Mbps decimals', () => {
            expect(formatBitrate(12_345_678)).toBe('12.3 Mbps');
            expect(formatBitrate(12_345_678, 'auto', 2)).toBe('12.35 Mbps');
        });

        it('can force a unit', () => {
            expect(formatBitrate(12_345_678, 'kbps')).toBe('12,345 kbps');
            expect(formatBitrate(500_000, 'Mbps')).toBe('0.5 Mbps');
        });

        it('uses a decimal comma where the locale does', () => {
            mockGlobalize.locale = 'de-DE';
            expect(formatBitrate(1_500_000)).toBe('1,5 Mbps');
        });
    });

    describe('formatChannels', () => {
        it('uses the singular string for mono', () => {
            expect(formatChannels(1)).toBe('1 channel');
        });

        it('uses the count string otherwise', () => {
            expect(formatChannels(6)).toBe('6 channels');
        });
    });

    describe('formatPercent', () => {
        it('formats a 0-100 percentage with limited decimals', () => {
            expect(formatPercent(42.57, 1)).toBe('42.6%');
            expect(formatPercent(42.57)).toBe('43%');
        });

        it('follows the locale percent format', () => {
            mockGlobalize.locale = 'fr-FR';
            expect(formatPercent(42.5, 1)).toBe('42,5\u00a0%');
        });
    });

    it('formats sample rate, bit depth and frame rate', () => {
        expect(formatSampleRate(44100)).toBe('44,100 Hz');
        expect(formatBitDepth(24)).toBe('24-bit');
        expect(formatFrameRate(23.976)).toBe('23.976 fps');
    });
});
