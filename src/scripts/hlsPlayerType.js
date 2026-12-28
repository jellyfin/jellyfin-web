import browser from './browser';
import appSettings from './settings/appSettings';

/**
 * HLS player implementations that can be selected by the user.
 * @enum {string}
 */
export const HlsPlayerType = {
    /** Let the client decide (the built-in default for the platform). */
    Auto: 'auto',
    /** Always use the HLS player of the platform's native media pipeline. */
    Native: 'native',
    /** Always use hls.js (MSE). AC-3/E-AC-3 audio is not offered in HLS streams. */
    HlsJs: 'hlsjs',
    /** Always use hls.js (MSE) and keep offering AC-3/E-AC-3 audio in HLS streams. */
    HlsJsPassthrough: 'hlsjs-passthrough'
};

/**
 * Checks if the HLS player implementation can be selected on this device.
 * The native player and hls.js behave differently depending on the TV model and firmware (surround audio,
 * Dolby Vision, seeking), so the choice is exposed on LG webOS only.
 * @returns {boolean} _true_ if the HLS player implementation is selectable.
 */
export function canSelectHlsPlayerType() {
    return !!browser.web0s;
}

/**
 * Checks if hls.js is usable on this device.
 * hls.js requires Media Source Extensions and is known to only work on webOS 4 or newer.
 * @returns {boolean} _true_ if hls.js can be selected.
 */
export function canSelectHlsJs() {
    return canSelectHlsPlayerType()
        && window.MediaSource != null /* eslint-disable-line compat/compat */
        // The webOS version can't be detected in the built-in browser. Leave the decision to the user in that case.
        && (browser.web0sVersion == null || browser.web0sVersion >= 4);
}

/**
 * Checks if the HLS player type is one of the hls.js variants.
 * @param {string} type The HLS player type.
 * @returns {boolean} _true_ if the type is a hls.js variant.
 */
export function isHlsJsPlayerType(type) {
    return type === HlsPlayerType.HlsJs || type === HlsPlayerType.HlsJsPassthrough;
}

/**
 * Gets the effective HLS player type for this device.
 * Unknown or unsupported values fall back to 'auto'.
 * @returns {string} The effective HLS player type.
 */
export function getHlsPlayerType() {
    if (!canSelectHlsPlayerType()) {
        return HlsPlayerType.Auto;
    }

    const type = appSettings.hlsPlayerType();

    if (type === HlsPlayerType.Native) {
        return type;
    }

    if (isHlsJsPlayerType(type) && canSelectHlsJs()) {
        return type;
    }

    return HlsPlayerType.Auto;
}
