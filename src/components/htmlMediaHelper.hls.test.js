import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MediaError } from 'types/mediaError';

const flushPromises = () => new Promise(resolve => setTimeout(resolve, 0));

describe('bindEventsToHlsPlayer()', () => {
    let Events;
    let bindEventsToHlsPlayer;
    let handleHlsJsMediaError;

    beforeEach(async () => {
        vi.spyOn(console, 'error').mockImplementation(() => { /* silence expected error */ });
        vi.spyOn(console, 'debug').mockImplementation(() => { /* silence expected debug output */ });
        // The media error recovery compares timestamps of performance.now(), so the tests control the clock
        vi.spyOn(performance, 'now').mockReturnValue(1000);

        // The module keeps media error recovery state, so every test gets a fresh copy
        vi.resetModules();
        Events = (await import('../utils/events.ts')).default;
        ({ bindEventsToHlsPlayer, handleHlsJsMediaError } = await import('./htmlMediaHelper'));
    });

    /** Binds the events of a fake hls player to a fake media element and instance. */
    function setup({ play = () => Promise.resolve() } = {}) {
        const hls = {
            handlers: {},
            on(event, handler) {
                this.handlers[event] = handler;
            },
            destroy: vi.fn(),
            startLoad: vi.fn(),
            recoverMediaError: vi.fn(),
            swapAudioCodec: vi.fn()
        };
        const elem = new EventTarget();
        elem.play = vi.fn(play);
        const instance = { _hlsPlayer: hls };
        const onErrorFn = vi.fn();
        const resolve = vi.fn();
        const reject = vi.fn();
        const onInstanceError = vi.fn();
        Events.on(instance, 'error', onInstanceError);

        bindEventsToHlsPlayer(instance, hls, elem, onErrorFn, resolve, reject);

        return {
            hls,
            elem,
            resolve,
            reject,
            onInstanceError,
            onErrorFn,
            async startPlayback() {
                hls.handlers.hlsManifestParsed();
                await flushPromises();
            },
            fragLoaded(type = 'main') {
                hls.handlers.hlsFragLoaded({}, { frag: { type } });
            },
            fireError(data) {
                hls.handlers.hlsError({}, data);
            }
        };
    }

    const fatal = (type, extra) => ({ type, fatal: true, details: 'test', ...extra });

    describe('before playback has started', () => {
        it('should reject once and destroy hls on a fatal error', () => {
            const { hls, reject, onInstanceError, fireError } = setup();

            fireError(fatal('otherError'));

            expect(reject).toHaveBeenCalledOnce();
            expect(reject).toHaveBeenCalledWith(undefined);
            expect(hls.destroy).toHaveBeenCalledOnce();
            expect(onInstanceError).not.toHaveBeenCalled();
        });

        it('should reject with a server error on a fatal network error with an http error code', () => {
            const { hls, reject, onInstanceError, fireError } = setup();

            fireError(fatal('networkError', { response: { code: 404 } }));

            expect(reject).toHaveBeenCalledOnce();
            expect(reject).toHaveBeenCalledWith(MediaError.SERVER_ERROR);
            expect(hls.destroy).toHaveBeenCalledOnce();
            expect(onInstanceError).not.toHaveBeenCalled();
        });

        it('should reject with a network error on a fatal network error with code 0', () => {
            const { hls, reject, onInstanceError, fireError } = setup();

            fireError(fatal('networkError', { response: { code: 0 } }));

            expect(reject).toHaveBeenCalledOnce();
            expect(reject).toHaveBeenCalledWith(MediaError.NETWORK_ERROR);
            expect(hls.destroy).toHaveBeenCalledOnce();
            expect(onInstanceError).not.toHaveBeenCalled();
        });

        // Current behaviour: the error after the failed start is reported on the instance, so it is reported twice
        // (reject and error event). This is the existing behaviour and is left as is: both reports end up in the
        // playback manager's error handling, so at worst the failure is handled twice, it is never lost.
        it('should reject at most once and report the second fatal error on the instance', () => {
            const { reject, onInstanceError, fireError } = setup();

            fireError(fatal('otherError'));
            fireError(fatal('otherError'));

            expect(reject).toHaveBeenCalledOnce();
            expect(onInstanceError).toHaveBeenCalledOnce();
            expect(onInstanceError.mock.calls[0][1]).toEqual({ type: MediaError.FATAL_HLS_ERROR });
        });

        it('should reject once media error recovery is exhausted', () => {
            // The recovery state is shared by all bindings, so the third media error within three seconds exhausts it
            // (the clock is fixed, so all of them happen at the same time)
            setup().fireError(fatal('mediaError'));
            setup().fireError(fatal('mediaError'));
            const { hls, reject, onInstanceError, fireError } = setup();

            fireError(fatal('mediaError'));

            expect(reject).toHaveBeenCalledOnce();
            expect(reject).toHaveBeenCalledWith();
            expect(hls.recoverMediaError).not.toHaveBeenCalled();
            expect(onInstanceError).not.toHaveBeenCalled();
        });

        it('should recover from the first media error without failing', () => {
            const { hls, reject, onInstanceError, fireError } = setup();

            fireError(fatal('mediaError'));

            expect(hls.recoverMediaError).toHaveBeenCalledOnce();
            expect(hls.destroy).not.toHaveBeenCalled();
            expect(reject).not.toHaveBeenCalled();
            expect(onInstanceError).not.toHaveBeenCalled();
        });

        it('should still reject on a later fatal error after a media error recovery attempt', () => {
            const { reject, onInstanceError, fireError } = setup();

            fireError(fatal('mediaError'));
            fireError(fatal('otherError'));

            expect(reject).toHaveBeenCalledOnce();
            expect(onInstanceError).not.toHaveBeenCalled();
        });

        it('should still reject when media error recovery is exhausted after an earlier recovery attempt', () => {
            const { reject, onInstanceError, fireError } = setup();

            fireError(fatal('mediaError'));
            fireError(fatal('mediaError'));
            expect(reject).not.toHaveBeenCalled();
            fireError(fatal('mediaError'));

            expect(reject).toHaveBeenCalledOnce();
            expect(onInstanceError).not.toHaveBeenCalled();
        });

        it.each([
            ['without a response', {}],
            ['without an http error code', { response: { code: 200 } }]
        ])('should reject with a network error on a fatal network error %s before the manifest was parsed', (_, extra) => {
            const { hls, reject, onInstanceError, fireError } = setup();

            fireError(fatal('networkError', extra));

            expect(hls.startLoad).not.toHaveBeenCalled();
            expect(hls.destroy).toHaveBeenCalledOnce();
            expect(reject).toHaveBeenCalledOnce();
            expect(reject).toHaveBeenCalledWith(MediaError.NETWORK_ERROR);
            expect(onInstanceError).not.toHaveBeenCalled();
        });

        it('should try to recover from a fatal network error after the manifest was parsed without failing', async () => {
            // The manifest is parsed but play() is still pending, so the start has not settled yet
            const { hls, reject, onInstanceError, startPlayback, fireError } = setup({ play: () => new Promise(() => { /* never settles */ }) });
            await startPlayback();

            fireError(fatal('networkError'));

            expect(hls.startLoad).toHaveBeenCalledOnce();
            expect(hls.destroy).not.toHaveBeenCalled();
            expect(reject).not.toHaveBeenCalled();
            expect(onInstanceError).not.toHaveBeenCalled();
        });

        it('should give network errors new recovery attempts once a fragment loaded before the start', async () => {
            // The manifest is parsed but play() is still pending, so the start has not settled yet
            const { hls, reject, startPlayback, fireError, fragLoaded } = setup({ play: () => new Promise(() => { /* never settles */ }) });
            await startPlayback();

            fireError(fatal('networkError'));
            fireError(fatal('networkError'));
            fragLoaded();
            fireError(fatal('networkError'));

            expect(hls.startLoad).toHaveBeenCalledTimes(3);
            expect(hls.destroy).not.toHaveBeenCalled();
            expect(reject).not.toHaveBeenCalled();
        });

        it('should reject with a network error once network recovery is exhausted', async () => {
            // The manifest is parsed but play() is still pending, so the start has not settled yet
            const { hls, reject, onInstanceError, startPlayback, fireError } = setup({ play: () => new Promise(() => { /* never settles */ }) });
            await startPlayback();

            fireError(fatal('networkError'));
            fireError(fatal('networkError'));
            expect(reject).not.toHaveBeenCalled();
            fireError(fatal('networkError'));

            expect(hls.startLoad).toHaveBeenCalledTimes(2);
            expect(hls.destroy).toHaveBeenCalledOnce();
            expect(reject).toHaveBeenCalledOnce();
            expect(reject).toHaveBeenCalledWith(MediaError.NETWORK_ERROR);
            expect(onInstanceError).not.toHaveBeenCalled();
        });

        it('should ignore non fatal errors', () => {
            const { hls, reject, onInstanceError, fireError } = setup();

            fireError({ type: 'otherError', fatal: false, details: 'test' });
            fireError({ type: 'mediaError', fatal: false, details: 'test' });
            fireError({ type: 'networkError', fatal: false, details: 'test', response: { code: 404 } });
            fireError({ type: 'networkError', fatal: false, details: 'test', response: { code: 503 } });

            expect(console.error).toHaveBeenCalled();
            expect(hls.destroy).not.toHaveBeenCalled();
            expect(hls.startLoad).not.toHaveBeenCalled();
            expect(hls.recoverMediaError).not.toHaveBeenCalled();
            expect(reject).not.toHaveBeenCalled();
            expect(onInstanceError).not.toHaveBeenCalled();
        });
    });

    describe('when playback has started', () => {
        it('should resolve and attach the media error handler once playback started', async () => {
            const { elem, resolve, reject, onErrorFn, startPlayback } = setup();
            vi.spyOn(elem, 'addEventListener');

            await startPlayback();

            expect(resolve).toHaveBeenCalledOnce();
            expect(reject).not.toHaveBeenCalled();
            expect(elem.addEventListener).toHaveBeenCalledWith('error', onErrorFn);
        });

        it('should report a later fatal error on the instance after a media error recovered before the start', async () => {
            const { hls, resolve, reject, onInstanceError, startPlayback, fireError } = setup();

            fireError(fatal('mediaError'));
            await startPlayback();
            fireError(fatal('otherError'));

            expect(hls.recoverMediaError).toHaveBeenCalledOnce();
            expect(resolve).toHaveBeenCalledOnce();
            expect(reject).not.toHaveBeenCalled();
            expect(onInstanceError).toHaveBeenCalledOnce();
            expect(onInstanceError.mock.calls[0][1]).toEqual({ type: MediaError.FATAL_HLS_ERROR });
        });

        it('should report a fatal error on the instance instead of rejecting', async () => {
            const { hls, reject, onInstanceError, startPlayback, fireError } = setup();
            await startPlayback();

            fireError(fatal('otherError'));

            expect(reject).not.toHaveBeenCalled();
            expect(hls.destroy).toHaveBeenCalledOnce();
            expect(onInstanceError).toHaveBeenCalledOnce();
            expect(onInstanceError.mock.calls[0][1]).toEqual({ type: MediaError.FATAL_HLS_ERROR });
        });

        it('should report a fatal network error with an http error code as a server error', async () => {
            const { hls, reject, onInstanceError, startPlayback, fireError } = setup();
            await startPlayback();

            fireError(fatal('networkError', { response: { code: 503 } }));

            expect(reject).not.toHaveBeenCalled();
            expect(hls.destroy).toHaveBeenCalledOnce();
            expect(onInstanceError).toHaveBeenCalledOnce();
            expect(onInstanceError.mock.calls[0][1]).toEqual({ type: MediaError.SERVER_ERROR });
        });

        it('should report a fatal network error with code 0 as a network error', async () => {
            const { hls, reject, onInstanceError, startPlayback, fireError } = setup();
            await startPlayback();

            fireError(fatal('networkError', { response: { code: 0 } }));

            expect(hls.startLoad).not.toHaveBeenCalled();
            expect(reject).not.toHaveBeenCalled();
            expect(onInstanceError).toHaveBeenCalledOnce();
            expect(onInstanceError.mock.calls[0][1]).toEqual({ type: MediaError.NETWORK_ERROR });
        });

        it('should report exhausted media error recovery on the instance', async () => {
            const { hls, reject, onInstanceError, startPlayback, fireError } = setup();
            await startPlayback();

            fireError(fatal('mediaError'));
            fireError(fatal('mediaError'));
            expect(onInstanceError).not.toHaveBeenCalled();
            fireError(fatal('mediaError'));

            expect(hls.recoverMediaError).toHaveBeenCalledTimes(2);
            expect(hls.swapAudioCodec).toHaveBeenCalledOnce();
            expect(reject).not.toHaveBeenCalled();
            expect(onInstanceError).toHaveBeenCalledOnce();
            expect(onInstanceError.mock.calls[0][1]).toEqual({ type: MediaError.FATAL_HLS_ERROR });
        });

        it('should keep reporting each later fatal error on the instance', async () => {
            const { onInstanceError, startPlayback, fireError } = setup();
            await startPlayback();

            fireError(fatal('otherError'));
            fireError(fatal('otherError'));

            expect(onInstanceError).toHaveBeenCalledTimes(2);
        });

        it('should leave non fatal network errors with an http error code to hls.js', async () => {
            const { hls, reject, onInstanceError, startPlayback, fireError } = setup();
            await startPlayback();

            fireError({ type: 'networkError', fatal: false, details: 'test', response: { code: 404 } });
            fireError({ type: 'networkError', fatal: false, details: 'test', response: { code: 503 } });

            expect(hls.destroy).not.toHaveBeenCalled();
            expect(hls.startLoad).not.toHaveBeenCalled();
            expect(reject).not.toHaveBeenCalled();
            expect(onInstanceError).not.toHaveBeenCalled();
        });

        it('should report a network error on the instance once network recovery is exhausted', async () => {
            const { hls, reject, onInstanceError, startPlayback, fireError } = setup();
            await startPlayback();

            fireError(fatal('networkError'));
            fireError(fatal('networkError'));
            expect(onInstanceError).not.toHaveBeenCalled();
            fireError(fatal('networkError'));

            expect(hls.startLoad).toHaveBeenCalledTimes(2);
            expect(hls.destroy).toHaveBeenCalledOnce();
            expect(reject).not.toHaveBeenCalled();
            expect(onInstanceError).toHaveBeenCalledOnce();
            expect(onInstanceError.mock.calls[0][1]).toEqual({ type: MediaError.NETWORK_ERROR });
        });

        it('should give network errors new recovery attempts once a fragment loaded again', async () => {
            const { hls, onInstanceError, startPlayback, fireError, fragLoaded } = setup();
            await startPlayback();

            fireError(fatal('networkError'));
            fireError(fatal('networkError'));
            fragLoaded();
            fireError(fatal('networkError'));
            fireError(fatal('networkError'));

            expect(hls.startLoad).toHaveBeenCalledTimes(4);
            expect(hls.destroy).not.toHaveBeenCalled();
            expect(onInstanceError).not.toHaveBeenCalled();

            fireError(fatal('networkError'));

            expect(hls.destroy).toHaveBeenCalledOnce();
            expect(onInstanceError).toHaveBeenCalledOnce();
        });

        it.each(['audio', 'subtitle'])('should not give network errors new recovery attempts when only %s fragments load', async (type) => {
            const { hls, onInstanceError, startPlayback, fireError, fragLoaded } = setup();
            await startPlayback();

            fireError(fatal('networkError'));
            fireError(fatal('networkError'));
            fragLoaded(type);
            fireError(fatal('networkError'));

            expect(hls.startLoad).toHaveBeenCalledTimes(2);
            expect(hls.destroy).toHaveBeenCalledOnce();
            expect(onInstanceError).toHaveBeenCalledOnce();
            expect(onInstanceError.mock.calls[0][1]).toEqual({ type: MediaError.NETWORK_ERROR });
        });

        it('should report a server error once hls.js marks a retried http error as fatal', async () => {
            const { hls, reject, onInstanceError, startPlayback, fireError } = setup();
            await startPlayback();

            fireError({ type: 'networkError', fatal: false, details: 'test', response: { code: 404 } });
            fireError(fatal('networkError', { response: { code: 404 } }));

            expect(reject).not.toHaveBeenCalled();
            expect(hls.destroy).toHaveBeenCalledOnce();
            expect(onInstanceError).toHaveBeenCalledOnce();
            expect(onInstanceError.mock.calls[0][1]).toEqual({ type: MediaError.SERVER_ERROR });
        });
    });

    describe('when play() fails after the manifest was parsed', () => {
        it('should reject once and not resolve', async () => {
            const { resolve, reject, onInstanceError, startPlayback, fireError } = setup({
                play: () => Promise.reject(Object.assign(new Error('NotSupportedError'), { name: 'NotSupportedError' }))
            });

            await startPlayback();
            fireError(fatal('otherError'));

            expect(resolve).not.toHaveBeenCalled();
            expect(reject).toHaveBeenCalledOnce();
            // Current behaviour: the fatal error after the failed start can't reject again, so it is reported on the
            // instance, which makes it a double report. This is the existing behaviour and is left as is: both reports
            // end up in the playback manager's error handling, so at worst the failure is handled twice, never lost.
            expect(onInstanceError).toHaveBeenCalledOnce();
        });
    });

    describe('handleHlsJsMediaError()', () => {
        function createInstance() {
            const hls = { recoverMediaError: vi.fn(), swapAudioCodec: vi.fn() };
            const instance = { _hlsPlayer: hls };
            const onInstanceError = vi.fn();
            Events.on(instance, 'error', onInstanceError);
            return { hls, instance, onInstanceError };
        }

        it('should return false without rejecting when there is no hls player', () => {
            const reject = vi.fn();

            expect(handleHlsJsMediaError({ _hlsPlayer: null }, reject)).toBe(false);
            expect(reject).not.toHaveBeenCalled();
        });

        it('should try to recover from the first error and return false', () => {
            const { hls, instance } = createInstance();
            const reject = vi.fn();

            expect(handleHlsJsMediaError(instance, reject)).toBe(false);
            expect(hls.recoverMediaError).toHaveBeenCalledOnce();
            expect(hls.swapAudioCodec).not.toHaveBeenCalled();
            expect(reject).not.toHaveBeenCalled();
        });

        it('should swap the audio codec on the second error within 3 seconds and return false', () => {
            const { hls, instance } = createInstance();
            const reject = vi.fn();

            handleHlsJsMediaError(instance, reject);

            expect(handleHlsJsMediaError(instance, reject)).toBe(false);
            expect(hls.swapAudioCodec).toHaveBeenCalledOnce();
            expect(hls.recoverMediaError).toHaveBeenCalledTimes(2);
            expect(reject).not.toHaveBeenCalled();
        });

        it('should reject and return true on the third error within 3 seconds', () => {
            const { instance, onInstanceError } = createInstance();
            const reject = vi.fn();

            handleHlsJsMediaError(instance, reject);
            handleHlsJsMediaError(instance, reject);

            expect(handleHlsJsMediaError(instance, reject)).toBe(true);
            expect(reject).toHaveBeenCalledOnce();
            expect(onInstanceError).not.toHaveBeenCalled();
        });

        it('should report on the instance and return true on the third error without a reject', () => {
            const { instance, onInstanceError } = createInstance();

            handleHlsJsMediaError(instance);
            handleHlsJsMediaError(instance);

            expect(handleHlsJsMediaError(instance)).toBe(true);
            expect(onInstanceError).toHaveBeenCalledOnce();
            expect(onInstanceError.mock.calls[0][1]).toEqual({ type: MediaError.FATAL_HLS_ERROR });
        });
    });
});
