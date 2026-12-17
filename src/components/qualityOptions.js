import globalize from '../lib/globalize';
import { formatBitrate } from '../utils/units';

const VIDEO_BITRATES = [
    120_000_000,
    80_000_000,
    60_000_000,
    40_000_000,
    20_000_000,
    15_000_000,
    10_000_000,
    8_000_000,
    6_000_000,
    4_000_000,
    3_000_000,
    1_500_000,
    720_000,
    420_000
];

const AUDIO_BITRATES = [
    2_000_000,
    1_500_000,
    1_000_000,
    320_000,
    256_000,
    192_000,
    128_000,
    96_000,
    64_000
];

// Built per call: names depend on the current locale and options get mutated when selected
function toQualityOption(bitrate) {
    return { name: formatBitrate(bitrate), bitrate };
}

function getAutoQualityOption(options) {
    return {
        name: globalize.translate('Auto'),
        bitrate: 0,
        selected: options.isAutomaticBitrateEnabled
    };
}

/**
 * Marks the option matching the current max bitrate as selected,
 * or shows it as the auto option's text when automatic bitrate is enabled.
 */
function selectQualityOption(qualityOptions, autoQualityOption, options) {
    const maxStreamingBitrate = options.currentMaxBitrate;
    if (!maxStreamingBitrate) return;

    const currentQualityOption = qualityOptions.find(o => o.bitrate > 0 && o.bitrate <= maxStreamingBitrate)
        ?? qualityOptions[qualityOptions.length - 1];

    if (!options.isAutomaticBitrateEnabled) {
        currentQualityOption.selected = true;
    } else {
        autoQualityOption.autoText = currentQualityOption.name;
    }
}

export function getVideoQualityOptions(options) {
    const videoBitRate = options.videoBitRate ?? -1;
    const videoCodec = options.videoCodec;
    let referenceBitRate = videoBitRate;

    const bitrateConfigurations = VIDEO_BITRATES.map(toQualityOption);

    const qualityOptions = [];
    const autoQualityOption = getAutoQualityOption(options);

    if (options.enableAuto) {
        qualityOptions.push(autoQualityOption);
    }

    if (videoBitRate > 0 && videoBitRate < bitrateConfigurations[0].bitrate) {
        // Slightly increase reference bitrate for high efficiency codecs when it is not too high
        // Ideally we only need to do this for transcoding to h264, but we need extra api request
        // to get that info which is not ideal for this.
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

    selectQualityOption(qualityOptions, autoQualityOption, options);

    return qualityOptions;
}

export function getAudioQualityOptions(options) {
    const qualityOptions = [];
    const autoQualityOption = getAutoQualityOption(options);

    if (options.enableAuto) {
        qualityOptions.push(autoQualityOption);
    }

    qualityOptions.push(...AUDIO_BITRATES.map(toQualityOption));

    selectQualityOption(qualityOptions, autoQualityOption, options);

    return qualityOptions;
}

export default {
    getVideoQualityOptions,
    getAudioQualityOptions
};
