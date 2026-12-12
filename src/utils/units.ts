import globalize from 'lib/globalize';

import { toDecimalString, toPercentString } from './number';

/**
 * Formats a value with a translated unit string (e.g. "{0} Mbps").
 * The number is rounded and formatted for the current locale before it is inserted.
 * @param {string} key The translation key of the unit string, containing a `{0}` placeholder.
 * @param {number} value The value to format.
 * @param {number} maximumFractionDigits The maximum number of decimals to show.
 * @returns {string} The localized value with its unit.
 */
export function formatUnit(key: string, value: number, maximumFractionDigits = 0): string {
    // Pre-round so the result is correct even where toDecimalString falls back to
    // value.toString() (no Intl); otherwise Intl's maximumFractionDigits handles it.
    const factor = 10 ** maximumFractionDigits;
    const rounded = Math.round(value * factor) / factor;

    return globalize.translate(key, toDecimalString(rounded, globalize.getCurrentDateTimeLocale(), { maximumFractionDigits }));
}

/**
 * Formats a percentage for the current locale.
 * @param {number} percent The percentage, from 0 to 100.
 * @param {number} maximumFractionDigits The maximum number of decimals to show.
 * @returns {string} The localized percentage (e.g. "42.5%" or "42,5 %").
 */
export function formatPercent(percent: number, maximumFractionDigits = 0): string {
    return toPercentString(percent / 100, globalize.getCurrentDateTimeLocale(), maximumFractionDigits);
}

export type BitrateUnit = 'auto' | 'kbps' | 'Mbps';

/**
 * Formats a bitrate with a localized unit.
 * @param {number} bitrate The bitrate in bits per second.
 * @param {BitrateUnit} unit The unit to use; `auto` uses Mbps from 1 Mbps upwards and kbps below.
 * @param {number} maximumFractionDigits The maximum number of decimals to show for Mbps values.
 * @returns {string} The localized bitrate (e.g. "8 Mbps" or "720 kbps").
 */
export function formatBitrate(bitrate: number, unit: BitrateUnit = 'auto', maximumFractionDigits = 1): string {
    if (unit === 'Mbps' || (unit === 'auto' && bitrate >= 1_000_000)) {
        return formatUnit('ValueBitrateMbps', bitrate / 1_000_000, maximumFractionDigits);
    }

    return formatUnit('ValueBitrateKbps', Math.floor(bitrate / 1000));
}

/**
 * Formats a sample rate with a localized unit.
 * @param {number} sampleRate The sample rate in Hz.
 * @returns {string} The localized sample rate (e.g. "48,000 Hz").
 */
export function formatSampleRate(sampleRate: number): string {
    return formatUnit('ValueSampleRateHz', sampleRate);
}

/**
 * Formats a bit depth with a localized unit.
 * @param {number} bitDepth The bit depth.
 * @returns {string} The localized bit depth (e.g. "24-bit").
 */
export function formatBitDepth(bitDepth: number): string {
    return formatUnit('ValueBitDepth', bitDepth);
}

/**
 * Formats a frame rate with a localized unit.
 * @param {number} frameRate The frame rate in frames per second.
 * @param {number} maximumFractionDigits The maximum number of decimals to show.
 * @returns {string} The localized frame rate (e.g. "23.976 fps").
 */
export function formatFrameRate(frameRate: number, maximumFractionDigits = 3): string {
    return formatUnit('ValueFrameRateFps', frameRate, maximumFractionDigits);
}

/**
 * Formats an audio channel count with a localized unit.
 * @param {number} channels The number of audio channels.
 * @returns {string} The localized channel count (e.g. "6 channels").
 */
export function formatChannels(channels: number): string {
    if (channels === 1) {
        return globalize.translate('ValueOneChannel');
    }

    return formatUnit('ValueChannelCount', channels);
}
