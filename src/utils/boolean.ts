import globalize from 'lib/globalize';

/**
 * Formats a flag as a localized "Yes" or "No".
 * @param {unknown} value The flag to format; any truthy value (e.g. a numeric `1`) is a "Yes".
 * @returns {string} The localized "Yes" or "No".
 */
export function formatBoolean(value: unknown): string {
    return globalize.translate(value ? 'Yes' : 'No');
}
