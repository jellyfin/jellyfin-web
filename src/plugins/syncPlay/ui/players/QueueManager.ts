/**
 * Module that replaces the PlaybackManager's queue.
 * @module components/syncPlay/ui/players/QueueManager
 */

import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { GroupRepeatMode } from '@jellyfin/sdk/lib/generated-client/models/group-repeat-mode';
import type { GroupShuffleMode } from '@jellyfin/sdk/lib/generated-client/models/group-shuffle-mode';

import type { MovePlaylistItemResult, NextItemInfo } from '@/components/playback/PlayQueueManager';
import type { Nullable } from '@/types/nullable';
import type SyncPlayManager from '@/plugins/syncPlay/core/Manager';
import type QueueCore from '@/plugins/syncPlay/core/QueueCore';

/**
 * Class that replaces the PlaybackManager's queue.
 */
class QueueManager {
    private queueCore: QueueCore;

    constructor(syncPlayManager: SyncPlayManager) {
        this.queueCore = syncPlayManager.getQueueCore();
    }

    /**
     * Placeholder for original PlayQueueManager method.
     */
    getPlaylist(): BaseItemDto[] {
        return this.queueCore.getPlaylist();
    }

    /**
     * Placeholder for original PlayQueueManager method.
     */
    setPlaylist() {
        // Do nothing.
    }

    /**
     * Placeholder for original PlayQueueManager method.
     */
    queue() {
        // Do nothing.
    }

    /**
     * Placeholder for original PlayQueueManager method.
     */
    shufflePlaylist() {
        // Do nothing.
    }

    /**
     * Placeholder for original PlayQueueManager method.
     */
    sortShuffledPlaylist() {
        // Do nothing.
    }

    /**
     * Placeholder for original PlayQueueManager method.
     */
    clearPlaylist() {
        // Do nothing.
    }

    /**
     * Placeholder for original PlayQueueManager method.
     */
    queueNext() {
        // Do nothing.
    }

    /**
     * Placeholder for original PlayQueueManager method.
     */
    getCurrentPlaylistIndex(): number {
        return this.queueCore.getCurrentPlaylistIndex();
    }

    /**
     * Placeholder for original PlayQueueManager method.
     */
    getCurrentItem(): Nullable<BaseItemDto> {
        const index = this.getCurrentPlaylistIndex();
        if (index >= 0) {
            const playlist = this.getPlaylist();
            return playlist[index];
        } else {
            return null;
        }
    }

    /**
     * Placeholder for original PlayQueueManager method.
     */
    getCurrentPlaylistItemId(): Nullable<string> {
        return this.queueCore.getCurrentPlaylistItemId();
    }

    /**
     * Placeholder for original PlayQueueManager method.
     */
    setPlaylistState() {
        // Do nothing.
    }

    /**
     * Placeholder for original PlayQueueManager method.
     */
    setPlaylistIndex() {
        // Do nothing.
    }

    /**
     * Placeholder for original PlayQueueManager method.
     */
    removeFromPlaylist() {
        // Do nothing.
    }

    /**
     * Placeholder for original PlayQueueManager method.
     */
    movePlaylistItem(): MovePlaylistItemResult {
        // Do nothing.
        return {
            result: 'noop'
        };
    }

    /**
     * Placeholder for original PlayQueueManager method.
     */
    reset() {
        // Do nothing.
    }

    /**
     * Placeholder for original PlayQueueManager method.
     */
    setRepeatMode() {
        // Do nothing.
    }

    /**
     * Placeholder for original PlayQueueManager method.
     */
    getRepeatMode(): GroupRepeatMode {
        return this.queueCore.getRepeatMode();
    }

    /**
     * Placeholder for original PlayQueueManager method.
     */
    setShuffleMode() {
        // Do nothing.
    }

    /**
     * Placeholder for original PlayQueueManager method.
     */
    toggleShuffleMode() {
        // Do nothing.
    }

    /**
     * Placeholder for original PlayQueueManager method.
     */
    getShuffleMode(): GroupShuffleMode {
        return this.queueCore.getShuffleMode();
    }

    /**
     * Placeholder for original PlayQueueManager method.
     */
    getNextItemInfo(): Nullable<NextItemInfo> {
        const playlist = this.getPlaylist();
        let newIndex: number;

        switch (this.getRepeatMode()) {
            case GroupRepeatMode.RepeatOne:
                newIndex = this.getCurrentPlaylistIndex();
                break;
            case GroupRepeatMode.RepeatAll:
                newIndex = this.getCurrentPlaylistIndex() + 1;
                if (newIndex >= playlist.length) {
                    newIndex = 0;
                }
                break;
            default:
                newIndex = this.getCurrentPlaylistIndex() + 1;
                break;
        }

        if (newIndex < 0 || newIndex >= playlist.length) {
            return null;
        }

        const item = playlist[newIndex];

        if (!item) {
            return null;
        }

        return {
            item: item,
            index: newIndex
        };
    }
}

export default QueueManager;
