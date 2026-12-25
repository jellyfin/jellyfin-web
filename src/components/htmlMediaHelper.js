import { Events as HlsEvents, ErrorTypes as HlsErrorTypes } from 'hls.js/dist/hls.js';

import appSettings from '../scripts/settings/appSettings';
import browser from '../scripts/browser';
import Events from '../utils/events.ts';
import { MediaError } from 'types/mediaError';

/**
 * Lazy-loads hls.js and applies the shared default configuration.
 *
 * The worker is loaded from the standalone `hls.worker.js` build, emitted as an asset by webpack.
 * Without `workerPath`, hls.js builds an inline worker by stringifying its own UMD wrapper, which
 * breaks once webpack has wrapped and rewritten that code.
 */
export function requireHlsPlayer() {
    return import('hls.js/dist/hls.js').then(({ default: hls }) => {
        hls.DefaultConfig.workerPath = new URL('hls.js/dist/hls.worker.js', import.meta.url).toString();
        hls.DefaultConfig.lowLatencyMode = false;
        hls.DefaultConfig.backBufferLength = Infinity;
        // deprecated with no viable replacement
        // eslint-disable-next-line @typescript-eslint/no-deprecated
        hls.DefaultConfig.liveBackBufferLength = 90;
        return hls;
    });
}

export function getSavedVolume() {
    return appSettings.get('volume') || 1;
}

export function saveVolume(value) {
    if (value) {
        appSettings.set('volume', value);
    }
}

export function getCrossOriginValue(mediaSource) {
    if (mediaSource.IsRemote) {
        return null;
    }

    return 'anonymous';
}

function canPlayNativeHls() {
    const media = document.createElement('video');

    return !!(media.canPlayType('application/x-mpegURL').replace(/no/, '')
            || media.canPlayType('application/vnd.apple.mpegURL').replace(/no/, ''));
}

export function enableHlsJsPlayerForCodecs(mediaSource, mediaType) {
    // Workaround for VP9 HLS support on desktop Safari
    // Force using HLS.js because desktop Safari's native HLS player does not play VP9 over HLS
    // browser.osx will return true on iPad, cannot use
    if (!browser.iOS && browser.safari && mediaSource.MediaStreams.some(x => x.Codec === 'vp9')) {
        return true;
    }
    return enableHlsJsPlayer(mediaSource.RunTimeTicks, mediaType);
}

export function enableHlsJsPlayer(runTimeTicks, mediaType) {
    if (window.MediaSource == null) {
        return false;
    }

    // hls.js is only in beta. needs more testing.
    if (browser.iOS) {
        return false;
    }

    // The native players on these devices support seeking live streams, no need to use hls.js here
    if (browser.tizen || browser.web0s) {
        return false;
    }

    if (canPlayNativeHls()) {
        // Android Webview's native HLS has performance and compatiblity issues
        if (browser.android && (mediaType === 'Audio' || mediaType === 'Video')) {
            return true;
        }

        // Chromium 141+ brings native HLS support that does not support switching HDR/SDR playlists.
        // Always use hls.js to avoid falling back to transcoding from remuxing and client side tone-mapping.
        if (browser.chrome || browser.edgeChromium || browser.opera) {
            return true;
        }

        // simple playback should use the native support
        if (runTimeTicks) {
            return false;
        }
    }

    return true;
}

let recoverDecodingErrorDate;
let recoverSwapAudioCodecDate;
/**
 * Tries to recover from a fatal hls.js media error.
 * @param {object} instance - The player instance.
 * @param {Function} [reject] - Rejects the pending start of playback, if it has not started yet.
 * @returns {boolean} True when recovery was given up and the error was handled by rejecting or by reporting it on
 * the instance. False when a recovery was only attempted or there is no hls player: the caller must then keep its
 * reject, as the error was not handled.
 */
export function handleHlsJsMediaError(instance, reject) {
    const hlsPlayer = instance._hlsPlayer;

    if (!hlsPlayer) {
        return false;
    }

    let now = Date.now();

    if (window.performance?.now) {
        now = performance.now();
    }

    if (!recoverDecodingErrorDate || (now - recoverDecodingErrorDate) > 3000) {
        recoverDecodingErrorDate = now;
        console.debug('try to recover media Error ...');
        hlsPlayer.recoverMediaError();
        return false;
    } else if (!recoverSwapAudioCodecDate || (now - recoverSwapAudioCodecDate) > 3000) {
        recoverSwapAudioCodecDate = now;
        console.debug('try to swap Audio Codec and recover media Error ...');
        hlsPlayer.swapAudioCodec();
        hlsPlayer.recoverMediaError();
        return false;
    } else {
        console.error('cannot recover, last media error recovery failed ...');

        if (reject) {
            reject();
        } else {
            onErrorInternal(instance, MediaError.FATAL_HLS_ERROR);
        }

        return true;
    }
}

export function onErrorInternal(instance, type) {
    // Needed for video
    if (instance.destroyCustomTrack) {
        instance.destroyCustomTrack(instance._mediaElement);
    }

    Events.trigger(instance, 'error', [{ type }]);
}

export function isValidDuration(duration) {
    return duration
            && !isNaN(duration)
            && duration !== Number.POSITIVE_INFINITY
            && duration !== Number.NEGATIVE_INFINITY;
}

function setCurrentTimeIfNeeded(element, seconds) {
    // If it's worth skipping (1 sec or less of a difference)
    if (Math.abs((element.currentTime || 0) - seconds) >= 1) {
        element.currentTime = seconds;
    }
}

export function seekOnPlaybackStart(instance, element, ticks, onMediaReady) {
    const seconds = (ticks || 0) / 10000000;

    if (seconds) {
        // Appending #t=xxx to the query string doesn't seem to work with HLS
        // For plain video files, not all browsers support it either

        if (element.duration >= seconds) {
            // media is ready, seek immediately
            setCurrentTimeIfNeeded(element, seconds);
            if (onMediaReady) onMediaReady();
        } else {
            // update video player position when media is ready to be sought
            const events = ['durationchange', 'loadeddata', 'play', 'loadedmetadata'];
            const onMediaChange = function(e) {
                if (element.currentTime === 0 && element.duration >= seconds) {
                    // seek only when video position is exactly zero,
                    // as this is true only if video hasn't started yet or
                    // user rewound to the very beginning
                    // (but rewinding cannot happen as the first event with media of non-empty duration)
                    console.debug(`seeking to ${seconds} on ${e.type} event`);
                    setCurrentTimeIfNeeded(element, seconds);
                    events.forEach(name => {
                        element.removeEventListener(name, onMediaChange);
                    });
                    if (onMediaReady) onMediaReady();
                }
            };
            events.forEach(name => {
                element.addEventListener(name, onMediaChange);
            });
        }
    }
}

export function resetSrc(elem) {
    elem.src = '';
    elem.innerHTML = '';
    elem.removeAttribute('src');
}

function onSuccessfulPlay(elem, onErrorFn) {
    elem.addEventListener('error', onErrorFn);
}

export function playWithPromise(elem, onErrorFn) {
    try {
        return elem.play()
            .catch((e) => {
                const errorName = (e.name || '').toLowerCase();
                // safari uses aborterror
                if (errorName === 'notallowederror'
                        || errorName === 'aborterror') {
                    // swallow this error because the user can still click the play button on the video element
                    return Promise.resolve();
                }
                return Promise.reject(e);
            })
            .then(() => {
                onSuccessfulPlay(elem, onErrorFn);
                return Promise.resolve();
            });
    } catch (err) {
        console.error('error calling video.play: ' + err);
        return Promise.reject();
    }
}

export function destroyCastPlayer(instance) {
    const player = instance._castPlayer;
    if (player) {
        try {
            player.unload();
        } catch (err) {
            console.error(err);
        }

        instance._castPlayer = null;
    }
}

export function destroyHlsPlayer(instance) {
    const player = instance._hlsPlayer;
    if (player) {
        try {
            player.destroy();
        } catch (err) {
            console.error(err);
        }

        instance._hlsPlayer = null;
    }
}

export function destroyFlvPlayer(instance) {
    const player = instance._flvPlayer;
    if (player) {
        try {
            player.unload();
            player.detachMediaElement();
            player.destroy();
        } catch (err) {
            console.error(err);
        }

        instance._flvPlayer = null;
    }
}

/**
 * How many times a fatal network error without an http error code (timeouts, playlist parsing errors) is retried with
 * startLoad() before giving up, while no main fragment loads in between. Each of these errors already comes after
 * hls.js exhausted its own retries or level switches. Network errors with code 0 or an http error code are not retried.
 */
const MAX_NETWORK_RECOVERY_ATTEMPTS = 2;

export function bindEventsToHlsPlayer(instance, hls, elem, onErrorFn, resolve, reject) {
    let pendingReject = reject;
    let manifestParsed = false;
    let networkRecoveryAttempts = 0;

    /**
     * Destroys hls and fails the start of playback if it is pending, or reports the error on the instance otherwise.
     * @param {MediaError|undefined} rejectError - The error the pending start is rejected with.
     * @param {MediaError} reportError - The error reported on the instance once playback started.
     */
    function destroyAndFail(rejectError, reportError) {
        hls.destroy();

        if (pendingReject) {
            pendingReject(rejectError);
            pendingReject = null;
        } else {
            onErrorInternal(instance, reportError);
        }
    }

    hls.on(HlsEvents.FRAG_LOADED, function (event, data) {
        // Main fragments load again, so a later network error gets a fresh set of recovery attempts. Audio or subtitle
        // fragments don't count, they can keep loading while the main ones fail ('main' is PlaylistLevelType.MAIN, which
        // the hls.js build used here doesn't export)
        if (data.frag?.type === 'main') {
            networkRecoveryAttempts = 0;
        }
    });

    hls.on(HlsEvents.MANIFEST_PARSED, function () {
        manifestParsed = true;
        playWithPromise(elem, onErrorFn).then(function () {
            // Playback has started: later errors must go through onErrorInternal, not the settled promise
            pendingReject = null;
            resolve();
        }, function () {
            if (pendingReject) {
                pendingReject();
                pendingReject = null;
            }
        });
    });

    hls.on(HlsEvents.ERROR, function (event, data) {
        console.error('HLS Error: Type: ' + data.type + ' Details: ' + (data.details || '') + ' Fatal: ' + (data.fatal || false) + ' Response code: ' + (data.response?.code ?? ''));

        // Non fatal errors are still being handled by hls.js (retries, level or redundant stream switches). When it runs
        // out of options, its error controller marks the same event as fatal before this listener runs
        if (data.fatal
                && data.type === HlsErrorTypes.NETWORK_ERROR
                && data.response?.code && data.response.code >= 400
        ) {
            console.debug('hls.js response error code: ' + data.response.code);
            destroyAndFail(MediaError.SERVER_ERROR, MediaError.SERVER_ERROR);
            return;
        }

        if (data.fatal) {
            switch (data.type) {
                case HlsErrorTypes.NETWORK_ERROR:

                    if (data.response && data.response.code === 0) {
                        // This could be a CORS error related to access control response headers

                        console.debug('hls.js response error code: ' + data.response.code);
                        destroyAndFail(MediaError.NETWORK_ERROR, MediaError.NETWORK_ERROR);
                    } else if (!manifestParsed) {
                        // startLoad() can't recover without a manifest, hls.js won't load it again
                        console.debug('fatal network error before the manifest was parsed, cannot recover');
                        destroyAndFail(MediaError.NETWORK_ERROR, MediaError.NETWORK_ERROR);
                    } else if (networkRecoveryAttempts < MAX_NETWORK_RECOVERY_ATTEMPTS) {
                        networkRecoveryAttempts++;
                        console.debug('fatal network error encountered, try to recover');
                        hls.startLoad();
                    } else {
                        console.debug('fatal network error encountered, recovery failed');
                        destroyAndFail(MediaError.NETWORK_ERROR, MediaError.NETWORK_ERROR);
                    }

                    break;
                case HlsErrorTypes.MEDIA_ERROR:
                    console.debug('fatal media error encountered, try to recover');
                    // Keep the reject callback while this was only a recovery attempt, a later fatal error
                    // before playback started must still reject the start
                    if (handleHlsJsMediaError(instance, pendingReject)) {
                        pendingReject = null;
                    }
                    break;
                default:

                    console.debug('Cannot recover from hls error - destroy and trigger error');
                    destroyAndFail(undefined, MediaError.FATAL_HLS_ERROR);
                    break;
            }
        }
    });
}

export function onEndedInternal(instance, elem, onErrorFn) {
    elem.removeEventListener('error', onErrorFn);

    resetSrc(elem);

    destroyHlsPlayer(instance);
    destroyFlvPlayer(instance);
    destroyCastPlayer(instance);

    const stopInfo = {
        src: instance._currentSrc
    };

    Events.trigger(instance, 'stopped', [stopInfo]);

    instance._currentTime = null;
    instance._currentSrc = null;
    instance._currentPlayOptions = null;
}

export function getBufferedRanges(instance, elem) {
    const ranges = [];
    const seekable = elem.buffered || [];

    let offset;
    const currentPlayOptions = instance._currentPlayOptions;
    if (currentPlayOptions) {
        offset = currentPlayOptions.transcodingOffsetTicks;
    }

    offset = offset || 0;

    for (let i = 0, length = seekable.length; i < length; i++) {
        let start = seekable.start(i);
        let end = seekable.end(i);

        if (!isValidDuration(start)) {
            start = 0;
        }
        if (!isValidDuration(end)) {
            // eslint-disable-next-line sonarjs/no-dead-store
            end = 0;
            continue;
        }

        ranges.push({
            start: (start * 10000000) + offset,
            end: (end * 10000000) + offset
        });
    }

    return ranges;
}
