import { afterEach, beforeEach, describe, expect, it, Mock, vi } from 'vitest';

import { appHost } from 'components/apphost';
import { keepScreenAwake } from './wakeLock';

vi.mock('components/apphost', () => ({
    appHost: {
        supports: vi.fn(() => true)
    }
}));

describe('keepScreenAwake', () => {
    let sentinelTarget: EventTarget;
    let mockSentinel: WakeLockSentinel;
    let requestMock: Mock<(type?: WakeLockType) => Promise<WakeLockSentinel>>;
    let releaseMock: Mock<() => Promise<void>>;

    function simulateTabSwitch(state: 'hidden' | 'visible') {
        vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
        vi.spyOn(document, 'hidden', 'get').mockReturnValue(state === 'hidden');

        document.dispatchEvent(new Event('visibilitychange'));
        window.dispatchEvent(new Event(state === 'hidden' ? 'blur' : 'focus'));

        if (state === 'hidden') {
            sentinelTarget.dispatchEvent(new Event('release'));
        }
    }

    beforeEach(() => {
        sentinelTarget = new EventTarget();

        releaseMock = vi.fn(async () => {
            Object.defineProperty(mockSentinel, 'released', { value: true });
            sentinelTarget.dispatchEvent(new Event('release'));
        });

        mockSentinel = Object.assign(sentinelTarget, {
            released: false,
            type: 'screen' as const,
            release: releaseMock,
            onrelease: null
        }) as unknown as WakeLockSentinel;

        requestMock = vi.fn().mockResolvedValue(mockSentinel);

        vi.stubGlobal('navigator', {
            ...navigator,
            wakeLock: { request: requestMock }
        });

        vi.spyOn(console, 'debug').mockImplementation(() => undefined);
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    });

    afterEach(async () => {
        // Ensure module-level sentinel value is cleared between tests
        await keepScreenAwake(false);
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('uses the native shell, if supported', async () => {
        const nativeShellMock = vi.fn();
        vi.stubGlobal('NativeShell', { keepScreenAwake: nativeShellMock });

        await keepScreenAwake(true);
        expect(nativeShellMock).toHaveBeenCalledTimes(1);
        expect(nativeShellMock).toHaveBeenCalledWith(true);

        await keepScreenAwake(false);
        expect(nativeShellMock).toHaveBeenCalledTimes(2);
        expect(nativeShellMock).toHaveBeenCalledWith(false);

        expect(requestMock).not.toHaveBeenCalled();
        expect(releaseMock).not.toHaveBeenCalled();
    });

    it('falls back to W3C screen wake lock API, if supported', async () => {
        await keepScreenAwake(true);
        expect(requestMock).toHaveBeenCalledExactlyOnceWith('screen');

        await keepScreenAwake(false);
        expect(releaseMock).toHaveBeenCalledTimes(1);
    });

    it('does not request a duplicate wake lock if one is already active', async () => {
        await keepScreenAwake(true);
        await keepScreenAwake(true);
        expect(requestMock).toHaveBeenCalledTimes(1);
    });

    it('re-acquires wake lock if the browser releases it externally', async () => {
        await keepScreenAwake(true);
        simulateTabSwitch('hidden');
        simulateTabSwitch('visible');
        expect(requestMock).toHaveBeenCalledTimes(2);
    });

    it('handles rejected wakeLock.request calls gracefully', async () => {
        requestMock.mockRejectedValueOnce(new DOMException('Low battery', 'NotAllowedError'));

        await expect(keepScreenAwake(true)).resolves.not.toThrow();
    });

    it('does nothing when screen waking is unsupported', async () => {
        vi.mocked(appHost.supports).mockReturnValue(false);
        vi.stubGlobal('navigator', {});

        await expect(keepScreenAwake(true)).resolves.not.toThrow();
        await expect(keepScreenAwake(false)).resolves.not.toThrow();
    });

    it('does not re-acquire wake lock that was never acquired', async () => {
        simulateTabSwitch('hidden');
        simulateTabSwitch('visible');

        expect(requestMock).not.toHaveBeenCalled();
    });
});
