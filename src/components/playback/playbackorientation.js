import { playbackManager } from './playbackmanager';
import layoutManager from '../layoutManager';
import Events from '../../utils/events.ts';

let orientationLocked;

function onOrientationChangeSuccess() {
    orientationLocked = true;
}

function onOrientationChangeError(err) {
    orientationLocked = false;
    console.error('error locking orientation: ' + err);
}

Events.on(playbackManager, 'playbackstart', function (e, player) {
    const isLocalVideo = player.isLocalPlayer && !player.isExternalPlayer && playbackManager.isPlayingVideo(player);

    if (isLocalVideo && layoutManager.mobile) {
        const legacyLock = window.screen.lockOrientation || window.screen.mozLockOrientation || window.screen.msLockOrientation;
        const lockOrientation = legacyLock || window.screen.orientation?.lock;
        const lockTarget = legacyLock ? window.screen : window.screen.orientation;

        if (lockOrientation) {
            try {
                const promise = lockOrientation.call(lockTarget, 'landscape');
                if (promise.then) {
                    promise.then(onOrientationChangeSuccess, onOrientationChangeError);
                } else {
                    // returns a boolean
                    orientationLocked = promise;
                }
            } catch (err) {
                onOrientationChangeError(err);
            }
        }
    }
});

Events.on(playbackManager, 'playbackstop', function (e, playbackStopInfo) {
    if (orientationLocked && !playbackStopInfo.nextMediaType) {
        const legacyUnlock = window.screen.unlockOrientation || window.screen.mozUnlockOrientation || window.screen.msUnlockOrientation;
        const unlockOrientation = legacyUnlock || window.screen.orientation?.unlock;
        const unlockTarget = legacyUnlock ? window.screen : window.screen.orientation;

        if (unlockOrientation) {
            try {
                unlockOrientation.call(unlockTarget);
            } catch (err) {
                console.error('error unlocking orientation: ' + err);
            }
            orientationLocked = false;
        }
    }
});
