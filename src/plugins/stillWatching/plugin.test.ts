import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import confirm from 'components/confirm/confirm';
import { MILLISECONDS_PER_HOUR } from 'constants/time';
import type { PlayOptions } from 'types/playOptions';

import StillWatchingPlugin from './plugin';

vi.mock('components/confirm/confirm', () => ({ default: vi.fn() }));
vi.mock('lib/globalize', () => ({ default: { translate: (key: string) => key } }));
vi.mock('scripts/inputManager', () => ({ default: { idleTime: () => 0 } }));
vi.mock('scripts/settings/userSettings', () => ({
    currentSettings: { stillWatchingPrompt: () => 'short' }
}));

describe('StillWatchingPlugin', () => {
    let plugin: StillWatchingPlugin;

    const playEpisode = async (id: string, options: PlayOptions) => {
        await plugin.intercept({ ...options, item: { Id: id, Type: BaseItemKind.Episode } });
        vi.advanceTimersByTime(MILLISECONDS_PER_HOUR);
    };

    beforeEach(() => {
        vi.useFakeTimers();
        vi.mocked(confirm).mockReset().mockResolvedValue(undefined);
        plugin = new StillWatchingPlugin();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('should prompt when the episode limit is reached by autoplay', async () => {
        await playEpisode('1', { isFirstItem: true });
        await playEpisode('2', { isAutoplay: true });
        expect(confirm).not.toHaveBeenCalled();

        await playEpisode('3', { isAutoplay: true });
        expect(confirm).toHaveBeenCalledOnce();
    });

    it('should not prompt when the user changes episodes', async () => {
        await playEpisode('1', { isFirstItem: true });
        await playEpisode('2', { isAutoplay: true });
        await playEpisode('3', { isAutoplay: false });
        expect(confirm).not.toHaveBeenCalled();
    });

    it('should restart the episode count when the user changes episodes', async () => {
        await playEpisode('1', { isFirstItem: true });
        await playEpisode('2', { isAutoplay: true });
        await playEpisode('3', { isAutoplay: false });
        await playEpisode('4', { isAutoplay: true });
        expect(confirm).not.toHaveBeenCalled();

        await playEpisode('5', { isAutoplay: true });
        expect(confirm).toHaveBeenCalledOnce();
    });
});
