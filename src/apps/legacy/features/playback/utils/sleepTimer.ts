import { MediaType } from '@jellyfin/sdk/lib/generated-client/models/media-type';

import type { PlaybackManager } from 'components/playback/playbackmanager';
import type { PlaybackStopInfo } from 'types/playbackStopInfo';
import type { Event } from 'utils/events';

import { PlaybackSubscriber } from './playbackSubscriber';

/** Pauses audio playback once a set amount of time has passed. */
export class SleepTimer extends PlaybackSubscriber {
    private endTime: number | undefined;
    private timeoutId: ReturnType<typeof setTimeout> | undefined;

    start(durationMs: number) {
        this.cancel();
        this.endTime = Date.now() + durationMs;
        this.timeoutId = setTimeout(() => this.expire(), durationMs);
    }

    cancel() {
        clearTimeout(this.timeoutId);
        this.endTime = undefined;
    }

    getRemainingTime() {
        if (this.endTime === undefined) return undefined;
        return Math.max(0, this.endTime - Date.now());
    }

    onPlaybackStop(_e: Event, info: PlaybackStopInfo) {
        // The timer must not pause a video or playback that is started later on
        if (info.nextMediaType !== MediaType.Audio) this.cancel();
    }

    onPlayerTimeUpdate() {
        // Timeouts can be throttled while the page is in the background,
        // so also check the time whenever the player reports progress
        if (this.endTime !== undefined && Date.now() >= this.endTime) this.expire();
    }

    private expire() {
        this.cancel();
        console.debug('[SleepTimer] pausing playback');
        this.playbackManager.pause(this.player);
    }
}

export const bindSleepTimer = (playbackManager: PlaybackManager) => new SleepTimer(playbackManager);
