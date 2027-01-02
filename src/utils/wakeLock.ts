/**
 * Screen wake lock API.
 */

import { AppFeature } from 'constants/appFeature';
import { appHost } from 'components/apphost';

let wakeLock: WakeLockSentinel | null = null;
let isEnabled: boolean = false;

/**
 * Prevents the screen from falling asleep if `enabled` is `true`.
 * Uses the {@link NativeShell} API, if supported; otherwise, falls back to the
 * [W3C Screen Wake Lock API](https://www.w3.org/TR/screen-wake-lock/).
 * @param enabled - Whether the screen must be kept awake.
 */
export async function keepScreenAwake(enabled: boolean) {
    isEnabled = enabled;

    if (!appHost.supports(AppFeature.ScreenWakeLock)) {
        console.warn('[WakeLock] Screen wake locks not supported');
        return;
    }

    if (window.NativeShell?.keepScreenAwake) {
        window.NativeShell.keepScreenAwake(isEnabled);
        return;
    }

    if (isEnabled && !wakeLock) {
        try {
            wakeLock = await navigator.wakeLock.request('screen');
        } catch (err) {
            console.error('[WakeLock] Failed to acquire screen wake lock:', err);
            return;
        }

        wakeLock.addEventListener('release', () => {
            console.debug('[WakeLock] Released screen wake lock');
            wakeLock = null;
        });

        console.debug('[WakeLock] Acquired screen wake lock');
    } else if (!isEnabled && wakeLock) {
        await wakeLock.release();
    }
}

if (!window.NativeShell?.keepScreenAwake) {
    document.addEventListener('visibilitychange', async () => {
        if (isEnabled && !wakeLock && document.visibilityState === 'visible') {
            console.debug('[WakeLock] Document visible, re-acquiring screen wake lock');
            await keepScreenAwake(true);
        }
    });
}
