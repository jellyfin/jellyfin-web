import globalize from '../lib/globalize';
import { toDecimalString } from '../utils/number';

/**
 * Gets the localized display name of a bitrate (e.g. "8 Mbps" or "720 kbps").
 * @param {number} bitrate The bitrate in bits per second.
 * @returns {string} The localized bitrate name.
 */
function getBitrateName(bitrate) {
    const locale = globalize.getCurrentDateTimeLocale();
    if (bitrate >= 1000000) {
        return globalize.translate('ValueBitrateMbps', toDecimalString(bitrate / 1000000, locale));
    }
    return globalize.translate('ValueBitrateKbps', toDecimalString(bitrate / 1000, locale));
}

export function getVideoQualityOptions(options) {
    const maxStreamingBitrate = options.currentMaxBitrate;
    const videoBitRate = options.videoBitRate ?? -1;
    const videoCodec = options.videoCodec;
    let referenceBitRate = videoBitRate;

    // Quality options are indexed by bitrate. If you must duplicate them, make sure each of them are unique (by making the last digit a 1)
    // Question: the maxHeight field seems not be used anywhere, is it safe to remove those?
    const bitrateConfigurations = [
        { maxHeight: 2160, bitrate: 120000000 },
        { maxHeight: 2160, bitrate: 80000000 },
        { maxHeight: 2160, bitrate: 60000000 },
        { maxHeight: 2160, bitrate: 40000000 },
        { maxHeight: 2160, bitrate: 20000000 },
        { maxHeight: 1440, bitrate: 15000000 },
        { maxHeight: 1440, bitrate: 10000000 },
        { maxHeight: 1080, bitrate: 8000000 },
        { maxHeight: 1080, bitrate: 6000000 },
        { maxHeight: 720, bitrate: 4000000 },
        { maxHeight: 720, bitrate: 3000000 },
        { maxHeight: 720, bitrate: 1500000 },
        { maxHeight: 480, bitrate: 720000 },
        { maxHeight: 360, bitrate: 420000 }
    ].map(c => ({ ...c, name: getBitrateName(c.bitrate) }));

    const qualityOptions = [];

    const autoQualityOption = {
        name: globalize.translate('Auto'),
        bitrate: 0,
        selected: options.isAutomaticBitrateEnabled
    };

    if (options.enableAuto) {
        qualityOptions.push(autoQualityOption);
    }

    if (videoBitRate > 0 && videoBitRate < bitrateConfigurations[0].bitrate) {
        // Slightly increase reference bitrate for high efficiency codecs when it is not too high
        // Ideally we only need to do this for transcoding to h264, but we need extra api request to get that info which is not ideal for this
        if (videoCodec && ['hevc', 'av1', 'vp9'].includes(videoCodec) && referenceBitRate <= 20000000) {
            referenceBitRate *= 1.5;
        }
        // Push one entry that has higher limit than video bitrate to allow using source bitrate when Auto is also limited
        const sourceOptions = bitrateConfigurations.filter((c) => c.bitrate > referenceBitRate).pop();
        qualityOptions.push(sourceOptions);
    }

    bitrateConfigurations.forEach((c) => {
        if (videoBitRate <= 0 || c.bitrate <= referenceBitRate) {
            qualityOptions.push(c);
        }
    });

    if (maxStreamingBitrate) {
        let selectedIndex = qualityOptions.length - 1;
        for (let i = 0, length = qualityOptions.length; i < length; i++) {
            const option = qualityOptions[i];

            if (option.bitrate > 0 && option.bitrate <= maxStreamingBitrate) {
                selectedIndex = i;
                break;
            }
        }

        const currentQualityOption = qualityOptions[selectedIndex];

        if (!options.isAutomaticBitrateEnabled) {
            currentQualityOption.selected = true;
        } else {
            autoQualityOption.autoText = currentQualityOption.name;
        }
    }

    return qualityOptions;
}

export function getAudioQualityOptions(options) {
    const maxStreamingBitrate = options.currentMaxBitrate;

    const qualityOptions = [];

    const autoQualityOption = {
        name: globalize.translate('Auto'),
        bitrate: 0,
        selected: options.isAutomaticBitrateEnabled
    };

    if (options.enableAuto) {
        qualityOptions.push(autoQualityOption);
    }

    qualityOptions.push({ name: getBitrateName(2000000), bitrate: 2000000 });
    qualityOptions.push({ name: getBitrateName(1500000), bitrate: 1500000 });
    qualityOptions.push({ name: getBitrateName(1000000), bitrate: 1000000 });
    qualityOptions.push({ name: getBitrateName(320000), bitrate: 320000 });
    qualityOptions.push({ name: getBitrateName(256000), bitrate: 256000 });
    qualityOptions.push({ name: getBitrateName(192000), bitrate: 192000 });
    qualityOptions.push({ name: getBitrateName(128000), bitrate: 128000 });
    qualityOptions.push({ name: getBitrateName(96000), bitrate: 96000 });
    qualityOptions.push({ name: getBitrateName(64000), bitrate: 64000 });

    if (maxStreamingBitrate) {
        let selectedIndex = qualityOptions.length - 1;
        for (let i = 0, length = qualityOptions.length; i < length; i++) {
            const option = qualityOptions[i];

            if (option.bitrate > 0 && option.bitrate <= maxStreamingBitrate) {
                selectedIndex = i;
                break;
            }
        }

        const currentQualityOption = qualityOptions[selectedIndex];

        if (!options.isAutomaticBitrateEnabled) {
            currentQualityOption.selected = true;
        } else {
            autoQualityOption.autoText = currentQualityOption.name;
        }
    }

    return qualityOptions;
}

export default {
    getVideoQualityOptions,
    getAudioQualityOptions
};
