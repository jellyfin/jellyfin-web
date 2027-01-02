import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PlaybackManager } from 'components/playback/playbackmanager';
import Events from 'utils/events';

import { SleepTimer } from './sleepTimer';
import { PlaybackManagerEvent } from '../constants/playbackManagerEvent';
import { PlayerEvent } from '../constants/playerEvent';

const MINUTE = 60 * 1000;

describe('SleepTimer', () => {
    const player = { name: 'test player' };
    let playbackManager: { getCurrentPlayer: () => unknown, pause: ReturnType<typeof vi.fn> };
    let sleepTimer: SleepTimer;

    beforeEach(() => {
        vi.useFakeTimers();
        playbackManager = {
            getCurrentPlayer: () => player,
            pause: vi.fn()
        };
        sleepTimer = new SleepTimer(playbackManager as unknown as PlaybackManager);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('should not be running initially', () => {
        expect(sleepTimer.getRemainingTime()).toBeUndefined();
    });

    it('should count down the remaining time', () => {
        sleepTimer.start(30 * MINUTE);
        expect(sleepTimer.getRemainingTime()).toBe(30 * MINUTE);

        vi.advanceTimersByTime(12 * MINUTE);
        expect(sleepTimer.getRemainingTime()).toBe(18 * MINUTE);
        expect(playbackManager.pause).not.toHaveBeenCalled();
    });

    it('should pause the current player once when the time is up', () => {
        sleepTimer.start(15 * MINUTE);

        vi.advanceTimersByTime(15 * MINUTE);
        expect(playbackManager.pause).toHaveBeenCalledOnce();
        expect(playbackManager.pause).toHaveBeenCalledWith(player);
        expect(sleepTimer.getRemainingTime()).toBeUndefined();

        vi.advanceTimersByTime(60 * MINUTE);
        expect(playbackManager.pause).toHaveBeenCalledOnce();
    });

    it('should pause on a player time update once the time is up, even if the timeout is late', () => {
        sleepTimer.start(15 * MINUTE);

        vi.setSystemTime(Date.now() + 14 * MINUTE);
        Events.trigger(player, PlayerEvent.TimeUpdate);
        expect(playbackManager.pause).not.toHaveBeenCalled();

        vi.setSystemTime(Date.now() + MINUTE);
        Events.trigger(player, PlayerEvent.TimeUpdate);
        expect(playbackManager.pause).toHaveBeenCalledOnce();
        expect(sleepTimer.getRemainingTime()).toBeUndefined();

        vi.advanceTimersByTime(15 * MINUTE);
        expect(playbackManager.pause).toHaveBeenCalledOnce();
    });

    it('should restart the countdown when started again', () => {
        sleepTimer.start(15 * MINUTE);
        vi.advanceTimersByTime(10 * MINUTE);

        sleepTimer.start(15 * MINUTE);
        vi.advanceTimersByTime(10 * MINUTE);
        expect(playbackManager.pause).not.toHaveBeenCalled();

        vi.advanceTimersByTime(5 * MINUTE);
        expect(playbackManager.pause).toHaveBeenCalledOnce();
    });

    it('should not pause when cancelled', () => {
        sleepTimer.start(15 * MINUTE);
        sleepTimer.cancel();

        expect(sleepTimer.getRemainingTime()).toBeUndefined();
        vi.advanceTimersByTime(30 * MINUTE);
        expect(playbackManager.pause).not.toHaveBeenCalled();
    });

    it('should keep running when playback moves on to the next track', () => {
        sleepTimer.start(15 * MINUTE);

        Events.trigger(playbackManager, PlaybackManagerEvent.PlaybackStop, [{ nextItem: { Id: 'next' }, nextMediaType: 'Audio' }]);
        expect(sleepTimer.getRemainingTime()).toBe(15 * MINUTE);
    });

    it.each([
        ['playback ends', { nextItem: null, nextMediaType: null }],
        ['a video is started', { nextItem: { Id: 'video' }, nextMediaType: 'Video' }]
    ])('should be cancelled when %s', (_, stopInfo) => {
        sleepTimer.start(15 * MINUTE);

        Events.trigger(playbackManager, PlaybackManagerEvent.PlaybackStop, [stopInfo]);
        expect(sleepTimer.getRemainingTime()).toBeUndefined();

        vi.advanceTimersByTime(30 * MINUTE);
        expect(playbackManager.pause).not.toHaveBeenCalled();
    });
});
