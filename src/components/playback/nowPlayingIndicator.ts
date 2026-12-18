import type { PlaybackManager } from './playbackmanager';
import { PlaybackSubscriber } from 'apps/legacy/features/playback/utils/playbackSubscriber';
import type { PlaybackStopInfo, PlayerState } from 'types/playbackStopInfo';
import type { PlayerPlugin } from 'types/plugin';
import type { Event } from 'utils/events';

export const NOW_PLAYING_CLASS = 'listItem-nowPlaying';

let nowPlayingItemId: string | null = null;

/**
 * Gets the id of the item that is currently playing, if any.
 * Used by the list view to mark the playing item when a list is rendered.
 */
export const getNowPlayingItemId = () => nowPlayingItemId;

/**
 * Marks the list items in `root` that match `itemId` as now playing and unmarks all others.
 */
export function markNowPlaying(root: ParentNode, itemId: string | null) {
    root.querySelectorAll<HTMLElement>('.listItem[data-id]').forEach(elem => {
        if (itemId && elem.dataset.id === itemId) {
            elem.classList.add(NOW_PLAYING_CLASS);
        } else {
            elem.classList.remove(NOW_PLAYING_CLASS);
        }
    });
}

function setNowPlayingItemId(itemId: string | null) {
    nowPlayingItemId = itemId;
    markNowPlaying(document, itemId);
}

class NowPlayingIndicator extends PlaybackSubscriber {
    onPlaybackStart(_e: Event, _player: PlayerPlugin, state: PlayerState) {
        setNowPlayingItemId(state.NowPlayingItem?.Id ?? null);
    }

    onPlaybackStop(_e: Event, info: PlaybackStopInfo) {
        // Only clear the indicator if the stopped item is the one we are showing
        if (info.state?.NowPlayingItem?.Id === nowPlayingItemId) {
            setNowPlayingItemId(null);
        }
    }
}

export const bindNowPlayingIndicator = (playbackManager: PlaybackManager) => new NowPlayingIndicator(playbackManager);
