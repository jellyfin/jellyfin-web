import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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
        // Mirrors lib/globalize: every argument goes through toLocaleString with the UI culture
        // (pinned to en-US here), so a raw number would ignore the date-time locale under test.
        translate: (key: string, ...args: unknown[]) => args.reduce<string>(
            (text, arg, i) => text.split(`{${i}}`).join((arg as { toLocaleString: (locale: string) => string }).toLocaleString('en-US')),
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

        it('rounds to whole numbers by default', () => {
            expect(formatUnit('ValueSampleRateHz', 44_100.6)).toBe('44,101 Hz');
            expect(formatUnit('ValueSampleRateHz', 44_100.4)).toBe('44,100 Hz');
        });

        it('groups large values', () => {
            expect(formatUnit('ValueSampleRateHz', 1_234_567_890)).toBe('1,234,567,890 Hz');
        });

        it('drops the fraction with 0 fraction digits', () => {
            expect(formatUnit('ValueFrameRateFps', 23.976, 0)).toBe('24 fps');
        });

        it('formats numbers for the current locale', () => {
            mockGlobalize.locale = 'fr-FR';
            const expected = `${(48_000).toLocaleString('fr-FR')} Hz`;

            expect(formatUnit('ValueSampleRateHz', 48_000)).toBe(expected);
            expect(expected).not.toBe('48,000 Hz');
        });

        it('uses the decimal comma of the locale', () => {
            mockGlobalize.locale = 'de-DE';

            expect(formatUnit('ValueFrameRateFps', 23.5, 1)).toBe('23,5 fps');
        });

        describe('without Intl', () => {
            afterEach(() => {
                vi.unstubAllGlobals();
            });

            it('still rounds to the maximum fraction digits', () => {
                vi.stubGlobal('Intl', undefined);

                expect(formatUnit('ValueFrameRateFps', 59.940_06, 1)).toBe('59.9 fps');
                expect(formatUnit('ValueSampleRateHz', 44_100.6)).toBe('44101 Hz');
            });
        });
    });

    describe('formatPercent', () => {
        it('formats a 0-100 percentage with limited decimals', () => {
            expect(formatPercent(42.57, 1)).toBe('42.6%');
            expect(formatPercent(42.57)).toBe('43%');
        });

        it('handles the bounds and values above 100', () => {
            expect(formatPercent(0)).toBe('0%');
            expect(formatPercent(100)).toBe('100%');
            expect(formatPercent(250)).toBe('250%');
        });

        it('rounds halves with 0 digits', () => {
            expect(formatPercent(42.5)).toBe('43%');
            expect(formatPercent(42.45, 1)).toBe('42.5%');
        });

        it('formats negative values', () => {
            expect(formatPercent(-12.5, 1)).toBe('-12.5%');
        });

        it('follows the locale percent format', () => {
            mockGlobalize.locale = 'fr-FR';
            const expected = (0.425).toLocaleString('fr-FR', { style: 'percent', maximumFractionDigits: 1 });

            expect(formatPercent(42.5, 1)).toBe(expected);
            expect(expected).not.toBe('42.5%');
            expect(expected).toContain('42,5');
        });

        it('uses a decimal comma in de-DE', () => {
            mockGlobalize.locale = 'de-DE';

            expect(formatPercent(42.5, 1)).toContain('42,5');
        });
    });

    describe('formatBitrate', () => {
        it.each([
            [0, 'auto', undefined, '0 kbps'],
            [500, 'auto', undefined, '0 kbps'],
            [720_000, 'auto', undefined, '720 kbps'],
            [999_999, 'auto', undefined, '999 kbps'],
            [1_000_000, 'auto', undefined, '1 Mbps'],
            [1_049_999, 'auto', undefined, '1 Mbps'],
            [1_050_000, 'auto', undefined, '1.1 Mbps'],
            [1_500_000, 'auto', undefined, '1.5 Mbps'],
            [120_000_000, 'auto', undefined, '120 Mbps'],
            [12_345_678, 'auto', undefined, '12.3 Mbps'],
            [12_345_678, 'auto', 2, '12.35 Mbps']
        ] as const)('formats %i (%s, digits %s) as %s', (bitrate, unit, digits, expected) => {
            expect(formatBitrate(bitrate, unit, digits)).toBe(expected);
        });

        it.each([
            [12_345_678, 'kbps', undefined, '12,345 kbps'],
            [12_345_678, 'kbps', 2, '12,345 kbps'],
            [500_000, 'Mbps', undefined, '0.5 Mbps'],
            [40_000, 'Mbps', undefined, '0 Mbps'],
            [1_500_000, 'Mbps', 0, '2 Mbps'],
            [1_400_000, 'Mbps', 0, '1 Mbps']
        ] as const)('forces the unit for %i (%s, digits %s) giving %s', (bitrate, unit, digits, expected) => {
            expect(formatBitrate(bitrate, unit, digits)).toBe(expected);
        });

        it('pins the behaviour for negative and NaN inputs', () => {
            expect(formatBitrate(-1)).toBe('-1 kbps');
            expect(formatBitrate(Number.NaN)).toBe('NaN kbps');
        });

        it('uses a decimal comma where the locale does', () => {
            mockGlobalize.locale = 'de-DE';
            expect(formatBitrate(1_500_000)).toBe('1,5 Mbps');
        });
    });

    describe('formatSampleRate', () => {
        it('formats with grouping', () => {
            expect(formatSampleRate(44_100)).toBe('44,100 Hz');
        });
    });

    describe('formatBitDepth', () => {
        it('formats the bit depth', () => {
            expect(formatBitDepth(24)).toBe('24-bit');
        });
    });

    describe('formatFrameRate', () => {
        it.each([
            [24, undefined, '24 fps'],
            [23.976, undefined, '23.976 fps'],
            [29.970_029_97, undefined, '29.97 fps'],
            [59.940_06, undefined, '59.94 fps'],
            [59.940_06, 1, '59.9 fps'],
            [59.940_06, 0, '60 fps']
        ] as const)('formats %d (digits %s) as %s', (frameRate, digits, expected) => {
            expect(formatFrameRate(frameRate, digits)).toBe(expected);
        });
    });

    describe('formatChannels', () => {
        it.each([
            [0, '0 channels'],
            [1, '1 channel'],
            [2, '2 channels'],
            [6, '6 channels']
        ])('formats %i as %s', (channels, expected) => {
            expect(formatChannels(channels)).toBe(expected);
        });
    });
});
