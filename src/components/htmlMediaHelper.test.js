import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { playWithPromise } from './htmlMediaHelper';

/** Creates a fake media element whose play() returns the given promise (or throws the given error). */
function createMediaElement(playResult) {
    const elem = new EventTarget();
    elem.play = vi.fn(() => {
        if (playResult instanceof Error) throw playResult;
        return playResult;
    });
    vi.spyOn(elem, 'addEventListener');
    return elem;
}

const createDomException = (name) => Object.assign(new Error(name), { name });

/** Lets the pending promise callbacks run (the tests run under fake timers). */
const flushPromises = () => vi.advanceTimersByTimeAsync(0);

/** Creates a play() promise that stays pending until it is settled by the test. */
function createControllablePlay() {
    const controls = {};
    controls.promise = new Promise((resolve, reject) => {
        controls.resolve = resolve;
        controls.reject = reject;
    });
    return controls;
}

/** Creates a play() promise that never settles. */
const createPendingPlay = () => new Promise(() => { /* never settles */ });

const errorListenerCalls = (elem) => elem.addEventListener.mock.calls.filter(([type]) => type === 'error');

const isSettled = async (promise) => {
    let settled = false;
    const markSettled = () => {
        settled = true;
    };
    promise.then(markSettled, markSettled);
    await flushPromises();
    return settled;
};

describe('playWithPromise()', () => {
    let warn;

    beforeEach(() => {
        vi.useFakeTimers();
        // Keeps the expected warning out of the test output, the warning tests assert on it.
        // restoreMocks restores the spy after each test.
        warn = vi.spyOn(console, 'warn').mockImplementation(() => { /* silence expected warning */ });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('should resolve and attach the error handler when play() resolves', async () => {
        const elem = createMediaElement(Promise.resolve());
        const onError = vi.fn();

        await expect(playWithPromise(elem, onError)).resolves.toBeUndefined();

        expect(errorListenerCalls(elem)).toEqual([['error', onError]]);
    });

    it('should resolve on the first playing event when play() never settles', async () => {
        const elem = createMediaElement(createPendingPlay());
        const onError = vi.fn();

        const promise = playWithPromise(elem, onError);
        expect(await isSettled(promise)).toBe(false);

        elem.dispatchEvent(new Event('playing'));

        await expect(promise).resolves.toBeUndefined();
        expect(errorListenerCalls(elem)).toEqual([['error', onError]]);
    });

    it('should attach the error handler only once when both playing and play() succeed', async () => {
        const play = createControllablePlay();
        const elem = createMediaElement(play.promise);
        const onError = vi.fn();

        const promise = playWithPromise(elem, onError);
        elem.dispatchEvent(new Event('playing'));
        play.resolve();
        await promise;
        await flushPromises();

        expect(errorListenerCalls(elem)).toEqual([['error', onError]]);
    });

    it.each(['NotAllowedError', 'AbortError'])('should resolve when play() rejects with %s', async (name) => {
        const elem = createMediaElement(Promise.reject(createDomException(name)));

        await expect(playWithPromise(elem, vi.fn())).resolves.toBeUndefined();
    });

    it('should reject with the error when play() rejects with any other error', async () => {
        const error = createDomException('NotSupportedError');
        const elem = createMediaElement(Promise.reject(error));
        const onError = vi.fn();

        await expect(playWithPromise(elem, onError)).rejects.toBe(error);

        // A late playing event must neither settle the promise again nor attach the error handler
        elem.dispatchEvent(new Event('playing'));
        await flushPromises();
        expect(errorListenerCalls(elem)).toHaveLength(0);
    });

    it('should reject when play() rejects without an error', async () => {
        const elem = createMediaElement(Promise.reject());

        await expect(playWithPromise(elem, vi.fn())).rejects.toBeUndefined();
    });

    it.each(['NotSupportedError', 'AbortError'])('should stay resolved when play() rejects with %s after the playing event', async (name) => {
        const play = createControllablePlay();
        const elem = createMediaElement(play.promise);
        const onError = vi.fn();

        const promise = playWithPromise(elem, onError);
        elem.dispatchEvent(new Event('playing'));
        await expect(promise).resolves.toBeUndefined();

        play.reject(createDomException(name));
        await flushPromises();

        expect(errorListenerCalls(elem)).toEqual([['error', onError]]);
    });

    it('should not let a replaced attempt be resolved by the playback of the next one', async () => {
        const elem = createMediaElement(createPendingPlay());
        const firstOnError = vi.fn();
        const secondOnError = vi.fn();

        const first = playWithPromise(elem, firstOnError);
        const second = playWithPromise(elem, secondOnError);
        elem.dispatchEvent(new Event('playing'));

        await expect(second).resolves.toBeUndefined();
        expect(await isSettled(first)).toBe(false);
        expect(errorListenerCalls(elem)).toEqual([['error', secondOnError]]);
    });

    it('should still detach the current attempt after a replaced attempt resolves through its play() promise', async () => {
        const firstPlay = createControllablePlay();
        const elem = createMediaElement(firstPlay.promise);
        const firstOnError = vi.fn();
        const secondOnError = vi.fn();
        const thirdOnError = vi.fn();

        const first = playWithPromise(elem, firstOnError);
        elem.play.mockReturnValueOnce(createPendingPlay());
        const second = playWithPromise(elem, secondOnError);
        firstPlay.resolve();
        await expect(first).resolves.toBeUndefined();

        elem.play.mockReturnValueOnce(createPendingPlay());
        const third = playWithPromise(elem, thirdOnError);
        elem.dispatchEvent(new Event('playing'));

        await expect(third).resolves.toBeUndefined();
        expect(await isSettled(second)).toBe(false);
        expect(errorListenerCalls(elem)).toEqual([
            ['error', firstOnError],
            ['error', thirdOnError]
        ]);
    });

    it('should still detach the current attempt after a replaced attempt rejects through its play() promise', async () => {
        const firstPlay = createControllablePlay();
        const elem = createMediaElement(firstPlay.promise);
        const error = createDomException('NotSupportedError');
        const secondOnError = vi.fn();
        const thirdOnError = vi.fn();

        const first = playWithPromise(elem, vi.fn());
        elem.play.mockReturnValueOnce(createPendingPlay());
        const second = playWithPromise(elem, secondOnError);
        firstPlay.reject(error);
        await expect(first).rejects.toBe(error);

        elem.play.mockReturnValueOnce(createPendingPlay());
        const third = playWithPromise(elem, thirdOnError);
        elem.dispatchEvent(new Event('playing'));

        await expect(third).resolves.toBeUndefined();
        expect(await isSettled(second)).toBe(false);
        expect(errorListenerCalls(elem)).toEqual([['error', thirdOnError]]);
    });

    it('should not settle anything when replacing an already settled attempt', async () => {
        const elem = createMediaElement(Promise.resolve());
        const firstOnError = vi.fn();
        await playWithPromise(elem, firstOnError);

        elem.play.mockReturnValueOnce(createPendingPlay());
        const second = playWithPromise(elem, vi.fn());

        expect(await isSettled(second)).toBe(false);
        expect(errorListenerCalls(elem)).toEqual([['error', firstOnError]]);
        elem.dispatchEvent(new Event('playing'));
        await expect(second).resolves.toBeUndefined();
    });

    it('should resolve and attach the error handler once when playing is dispatched from inside play()', async () => {
        const elem = createMediaElement();
        const onError = vi.fn();
        elem.play = vi.fn(() => {
            elem.dispatchEvent(new Event('playing'));
            return createPendingPlay();
        });

        await expect(playWithPromise(elem, onError)).resolves.toBeUndefined();

        expect(errorListenerCalls(elem)).toEqual([['error', onError]]);
    });

    it('should not attach the error handler again on a playing event after the promise settled', async () => {
        const elem = createMediaElement(Promise.resolve());
        await playWithPromise(elem, vi.fn());

        elem.dispatchEvent(new Event('playing'));
        await flushPromises();

        expect(errorListenerCalls(elem)).toHaveLength(1);
    });

    describe('pending play() promise warning', () => {
        it('should warn once when play() is still pending 1 s after the playing event', async () => {
            const elem = createMediaElement(createPendingPlay());

            const promise = playWithPromise(elem, vi.fn());
            elem.dispatchEvent(new Event('playing'));
            await promise;

            await vi.advanceTimersByTimeAsync(999);
            expect(warn).not.toHaveBeenCalled();

            await vi.advanceTimersByTimeAsync(1);
            await vi.advanceTimersByTimeAsync(5000);
            expect(warn).toHaveBeenCalledOnce();
        });

        it('should clear the warning as soon as play() resolves after the playing event', async () => {
            const play = createControllablePlay();
            const elem = createMediaElement(play.promise);

            const promise = playWithPromise(elem, vi.fn());
            elem.dispatchEvent(new Event('playing'));
            play.resolve();
            await promise;
            await flushPromises();

            await vi.advanceTimersByTimeAsync(1000);
            expect(warn).not.toHaveBeenCalled();
        });

        it('should clear the warning as soon as play() rejects after the playing event', async () => {
            const play = createControllablePlay();
            const elem = createMediaElement(play.promise);

            const promise = playWithPromise(elem, vi.fn());
            elem.dispatchEvent(new Event('playing'));
            play.reject(createDomException('NotSupportedError'));
            await promise;
            await flushPromises();

            await vi.advanceTimersByTimeAsync(1000);
            expect(warn).not.toHaveBeenCalled();
        });

        it('should never arm the warning when play() settles before the playing event', async () => {
            const elem = createMediaElement(Promise.resolve());

            await playWithPromise(elem, vi.fn());
            elem.dispatchEvent(new Event('playing'));

            await vi.advanceTimersByTimeAsync(1000);
            expect(warn).not.toHaveBeenCalled();
        });
    });

    describe('when play() throws or returns no promise', () => {
        it('should reject without a value, stop listening and never attach the error handler', async () => {
            const error = vi.spyOn(console, 'error').mockImplementation(() => { /* silence expected error */ });
            const elem = createMediaElement(new Error('play is not a function'));
            const onError = vi.fn();

            const promise = playWithPromise(elem, onError);
            await expect(promise).rejects.toBeUndefined();
            expect(error).toHaveBeenCalledOnce();

            elem.dispatchEvent(new Event('playing'));
            await flushPromises();

            expect(errorListenerCalls(elem)).toHaveLength(0);
            await expect(promise).rejects.toBeUndefined();
        });

        it('should not warn when play() throws after dispatching playing', async () => {
            vi.spyOn(console, 'error').mockImplementation(() => { /* silence expected error */ });
            const elem = createMediaElement();
            elem.play = vi.fn(() => {
                elem.dispatchEvent(new Event('playing'));
                throw new Error('play failed');
            });

            await expect(playWithPromise(elem, vi.fn())).resolves.toBeUndefined();

            await vi.advanceTimersByTimeAsync(1000);
            expect(warn).not.toHaveBeenCalled();
        });

        it('should reject when play() returns undefined', async () => {
            const error = vi.spyOn(console, 'error').mockImplementation(() => { /* silence expected error */ });
            const elem = createMediaElement(undefined);
            const onError = vi.fn();

            await expect(playWithPromise(elem, onError)).rejects.toBeUndefined();

            expect(error).toHaveBeenCalledOnce();
            expect(errorListenerCalls(elem)).toHaveLength(0);
        });
    });
});
